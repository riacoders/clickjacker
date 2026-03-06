import express from 'express'
import dns from 'dns/promises'
import cors from 'cors'
import http from 'node:http'
import https from 'node:https'

const app = express()

const DNS_ERROR_CODES = new Set(['ENOTFOUND', 'EAI_AGAIN', 'ENODATA'])
const NETWORK_ERROR_CODES = new Set([
	'ECONNREFUSED',
	'ECONNRESET',
	'EHOSTUNREACH',
	'ENETUNREACH',
	'UND_ERR_SOCKET',
	'UND_ERR_CONNECT_TIMEOUT',
	'UND_ERR_HEADERS_TIMEOUT',
	// TLS/SSL errors we treat as network failures
	'SELF_SIGNED_CERT_IN_CHAIN',
	'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
	'ERR_TLS_CERT_ALTNAME_INVALID',
	'CERT_HAS_EXPIRED',
	'DEPTH_ZERO_SELF_SIGNED_CERT',
])
const REQUEST_TIMEOUT_MS = Number.parseInt(
	process.env.REQUEST_TIMEOUT_MS || '12000',
	10,
)
const FALLBACK_DNS_SERVERS = (process.env.DNS_FALLBACK_SERVERS || '')
	.split(',')
	.map(server => server.trim())
	.filter(Boolean)

app.use(cors({ origin: ['http://localhost:5173', 'http://192.168.0.35:5173'] }))
app.use(express.json())

function getErrorCode(error) {
	return error?.cause?.code || error?.code || null
}

async function resolveWithFallback(hostname) {
	try {
		const primary = await dns.lookup(hostname)
		return { ...primary, dnsSource: 'system' }
	} catch (primaryError) {
		const code = getErrorCode(primaryError)
		if (!DNS_ERROR_CODES.has(code) || FALLBACK_DNS_SERVERS.length === 0) {
			throw primaryError
		}

		for (const server of FALLBACK_DNS_SERVERS) {
			const resolver = new dns.Resolver()
			resolver.setServers([server])

			try {
				const ipv4 = await resolver.resolve4(hostname)
				if (ipv4.length > 0) {
					return { address: ipv4[0], family: 4, dnsSource: server }
				}
			} catch (ipv4Error) {
				const ipv4Code = getErrorCode(ipv4Error)
				if (!DNS_ERROR_CODES.has(ipv4Code)) {
					throw ipv4Error
				}
			}

			try {
				const ipv6 = await resolver.resolve6(hostname)
				if (ipv6.length > 0) {
					return { address: ipv6[0], family: 6, dnsSource: server }
				}
			} catch (ipv6Error) {
				const ipv6Code = getErrorCode(ipv6Error)
				if (!DNS_ERROR_CODES.has(ipv6Code)) {
					throw ipv6Error
				}
			}
		}

		throw primaryError
	}
}

// whether to allow invalid TLS certificates (self-signed, expired, etc).
// defaults to true for this testing proxy; set INSECURE_TLS=0 or "false"
// to require valid certificates.
const INSECURE_TLS =
	process.env.INSECURE_TLS === undefined ||
	!(process.env.INSECURE_TLS === '0' || process.env.INSECURE_TLS === 'false')

function requestHeaders(parsedUrl, resolved) {
	const client = parsedUrl.protocol === 'https:' ? https : http
	const port = parsedUrl.port ? Number(parsedUrl.port) : undefined
	const path = `${parsedUrl.pathname}${parsedUrl.search}`

	return new Promise((resolve, reject) => {
		const options = {
			protocol: parsedUrl.protocol,
			hostname: parsedUrl.hostname,
			port,
			path,
			method: 'GET',
			lookup: (hostname, options, callback) => {
				const all =
					typeof options === 'object' &&
					options !== null &&
					options.all === true

				if (hostname === parsedUrl.hostname) {
					if (all) {
						callback(null, [
							{ address: resolved.address, family: resolved.family },
						])
						return
					}

					callback(null, resolved.address, resolved.family)
					return
				}

				dns
					.lookup(hostname, options)
					.then(result => {
						if (all) {
							callback(null, result)
							return
						}

						callback(null, result.address, result.family)
					})
					.catch(lookupError => callback(lookupError))
			},
		}

		// if using HTTPS and insecure TLS is allowed, create agent that skips
		// certificate verification. this lets us talk to self-signed hosts.
		if (parsedUrl.protocol === 'https:') {
			options.agent = new https.Agent({ rejectUnauthorized: !INSECURE_TLS })
		}

		const req = client.request(options, response => {
			response.resume()
			resolve(response.headers)
		})

		req.setTimeout(REQUEST_TIMEOUT_MS, () => {
			req.destroy(
				Object.assign(new Error('Target server timeout'), {
					code: 'ETIMEDOUT',
				}),
			)
		})

		req.on('error', reject)
		req.end()
	})
}

function headerValue(headers, name) {
	const value = headers[name]
	if (Array.isArray(value)) {
		return value.join('; ')
	}
	return value || 'Not Set'
}

app.post('/api/test', async (req, res) => {
	try {
		const rawUrl = req.body?.url

		if (typeof rawUrl !== 'string' || rawUrl.trim() === '') {
			return res.status(400).json({ error: 'URL is required' })
		}

		const url = rawUrl.trim()

		let parsedUrl
		try {
			parsedUrl = new URL(url)
		} catch {
			return res.status(400).json({ error: 'Invalid URL format' })
		}

		if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
			return res
				.status(400)
				.json({ error: 'URL must start with http:// or https://' })
		}

		let resolved
		try {
			resolved = await resolveWithFallback(parsedUrl.hostname)
		} catch (dnsError) {
			const dnsCode = getErrorCode(dnsError)
			if (DNS_ERROR_CODES.has(dnsCode)) {
				return res.status(400).json({
					error: `Hostname could not be resolved: ${parsedUrl.hostname}`,
				})
			}
			throw dnsError
		}

		let headers
		try {
			headers = await requestHeaders(parsedUrl, resolved)
		} catch (fetchError) {
			const fetchCode = getErrorCode(fetchError)

			if (DNS_ERROR_CODES.has(fetchCode)) {
				return res.status(400).json({
					error: `Hostname could not be resolved: ${parsedUrl.hostname}`,
				})
			}

			if (fetchCode === 'ETIMEDOUT' || fetchError?.name === 'AbortError') {
				return res.status(504).json({ error: 'Target server timeout' })
			}

			if (NETWORK_ERROR_CODES.has(fetchCode)) {
				return res.status(502).json({
					error: `Could not connect to target server (${fetchCode})`,
				})
			}

			// generic fallback includes actual message for easier debugging
			return res.status(502).json({
				error: `Failed to fetch target URL (${fetchCode || 'UNKNOWN'}): ${fetchError.message}`,
			})
		}

		res.json({
			site: parsedUrl.href,
			ip: resolved.address,
			dnsSource: resolved.dnsSource,
			time: new Date().toString(),
			xfo: headerValue(headers, 'x-frame-options'),
			csp: headerValue(headers, 'content-security-policy'),
		})
	} catch (err) {
		console.error('SERVER ERROR:', err)
		res.status(500).json({ error: 'Internal Server Error' })
	}
})

app.listen(5000, () => {
	console.log('API running on http://localhost:5000')
})
