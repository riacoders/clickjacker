import https from 'node:https'

const url = new URL('https://core-zarmitan.uru.ngmk.uz/')

const req = https.request(url, res => {
	console.log('statusCode', res.statusCode)
	res.on('data', d => {})
})
req.on('error', e => {
	console.error('error', e.code, e.message)
})
req.end()
