import fetch from 'node-fetch'

async function run() {
	for (const url of [
		'https://core-zarmitan.uru.ngmk.uz/',
		'https://not-a.real.domain/',
	]) {
		console.log('testing', url)
		const resp = await fetch('http://localhost:5000/api/test', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ url }),
		})
		console.log('status', resp.status)
		console.log(await resp.text())
		console.log('---')
	}
}

run().catch(console.error)
