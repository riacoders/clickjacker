import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'

interface ScanSuccess {
	site: string
	ip: string
	time?: string
	xfo: string
	csp: string
}

interface ScanFailure {
	error: string
}

type ScanResult = ScanSuccess | ScanFailure
type Theme = 'dark' | 'light'

const API_URL = 'http://localhost:5000/api/test'
const THEME_STORAGE_KEY = 'clickjacker-theme'

function getInitialTheme(): Theme {
	if (typeof window === 'undefined') {
		return 'dark'
	}

	const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY)

	if (savedTheme === 'dark' || savedTheme === 'light') {
		return savedTheme
	}

	return window.matchMedia('(prefers-color-scheme: dark)').matches
		? 'dark'
		: 'light'
}

function normalizeUrl(value: string) {
	const trimmedValue = value.trim()

	if (!trimmedValue) {
		return ''
	}

	return /^https?:\/\//i.test(trimmedValue)
		? trimmedValue
		: `https://${trimmedValue}`
}

function isValidUrl(value: string) {
	if (!value) {
		return false
	}

	try {
		new URL(value)
		return true
	} catch {
		return false
	}
}

function hasError(result: ScanResult | null): result is ScanFailure {
	return Boolean(result && 'error' in result)
}

function isHeaderNotSet(value: string) {
	const normalizedValue = value.trim().toLowerCase()

	return (
		!normalizedValue ||
		normalizedValue === 'not set' ||
		normalizedValue === 'mavjud emas'
	)
}

function isClickjackingVulnerable(xfo: string, csp: string) {
	const xfoValue = xfo.toUpperCase()
	const cspValue = csp.toLowerCase()

	const xfoSafe =
		xfoValue.includes('DENY') ||
		xfoValue.includes('SAMEORIGIN') ||
		xfoValue.includes('ALLOW-FROM')

	const hasFrameAncestors = cspValue.includes('frame-ancestors')
	const cspAllowsAll = cspValue.includes('frame-ancestors *')

	return !(xfoSafe || (hasFrameAncestors && !cspAllowsAll))
}

async function parseResponse<T>(response: Response) {
	return (await response.json()) as T
}

export default function App() {
	const [url, setUrl] = useState('')
	const [result, setResult] = useState<ScanResult | null>(null)
	const [loading, setLoading] = useState(false)
	const [theme, setTheme] = useState<Theme>(() => getInitialTheme())

	useEffect(() => {
		document.documentElement.dataset.theme = theme
		window.localStorage.setItem(THEME_STORAGE_KEY, theme)
	}, [theme])

	const isDark = theme === 'dark'
	const normalizedUrl = normalizeUrl(url)
	const previewUrl = isValidUrl(normalizedUrl) ? normalizedUrl : ''
	const errorResult = hasError(result) ? result : null
	const successResult = result && !hasError(result) ? result : null
	const vulnerabilityDetected = successResult
		? isClickjackingVulnerable(successResult.xfo, successResult.csp)
		: false
	const panelClass = isDark
		? 'border-white/12 bg-white/8 shadow-slate-950/20'
		: 'border-slate-200/90 bg-white/75 shadow-sky-900/10'
	const innerPanelClass = isDark
		? 'border-white/12 bg-slate-950/35'
		: 'border-slate-200/90 bg-white/90'
	const titleClass = isDark ? 'text-white' : 'text-slate-900'
	const subTextClass = isDark ? 'text-slate-400' : 'text-slate-600'
	const badgeClass = isDark
		? 'border-white/10 bg-white/6 text-slate-300'
		: 'border-slate-200 bg-white text-slate-600'
	const inputClass = isDark
		? 'border-white/10 bg-white/6 text-white placeholder:text-slate-500 focus:border-cyan-300/50 focus:bg-white/10 focus:ring-cyan-300/10'
		: 'border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:border-sky-400 focus:bg-white focus:ring-sky-300/20'
	const previewShellClass = isDark
		? 'border-white/10 bg-slate-950/45'
		: 'border-slate-200/90 bg-white/90'
	const previewTopClass = isDark
		? 'border-white/8 bg-white/4'
		: 'border-slate-200/90 bg-slate-100'
	const addressClass = isDark
		? 'bg-white/6 text-slate-400'
		: 'bg-white text-slate-500'
	const previewBodyClass = isDark
		? 'border-white/8 bg-slate-950/70'
		: 'border-slate-200/90 bg-slate-50'
	const resultTableClass = isDark
		? 'border-white/10 bg-slate-950/35'
		: 'border-slate-200/90 bg-white/90'
	const errorCardClass = isDark
		? 'border-rose-300/30 bg-rose-300/10 text-rose-100'
		: 'border-rose-300/40 bg-rose-50 text-rose-700'
	const errorLabelClass = isDark ? 'text-rose-200/80' : 'text-rose-500'
	const toggleButtonClass = isDark
		? 'border-white/10 bg-white/6 text-slate-100 hover:bg-white/10'
		: 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
	const statusClass = vulnerabilityDetected
		? isDark
			? 'border-rose-300/35 bg-rose-400/18 text-rose-50'
			: 'border-rose-300/40 bg-rose-50 text-rose-700'
		: isDark
			? 'border-emerald-300/30 bg-emerald-300/10 text-emerald-50'
			: 'border-emerald-300/40 bg-emerald-50 text-emerald-700'
	const orbOneClass = isDark ? 'bg-cyan-400/20' : 'bg-sky-300/30'
	const orbTwoClass = isDark ? 'bg-emerald-300/15' : 'bg-emerald-200/35'
	const beamClass = isDark ? 'via-white/35' : 'via-slate-500/20'

	const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault()

		if (!previewUrl) {
			setResult({ error: "Iltimos, to'g'ri URL kiriting." })
			return
		}

		setLoading(true)
		setResult(null)

		try {
			const response = await fetch(API_URL, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ url: previewUrl }),
			})

			const payload = await parseResponse<
				Partial<ScanSuccess> & { error?: string }
			>(response)

			if (!response.ok) {
				throw new Error(payload.error || "Tekshiruvni yakunlab bo'lmadi.")
			}

			setResult({
				site: payload.site || previewUrl,
				ip: payload.ip || 'Aniqlanmadi',
				time: payload.time,
				xfo: payload.xfo || 'Not Set',
				csp: payload.csp || 'Not Set',
			})
		} catch (error) {
			const message =
				error instanceof Error ? error.message : "Noma'lum xatolik yuz berdi."
			setResult({ error: message })
		} finally {
			setLoading(false)
		}
	}

	return (
		<main className='relative min-h-screen overflow-hidden px-4 py-8 sm:px-6 lg:px-10'>
			<div className='pointer-events-none absolute inset-0'>
				<div
					className={`absolute left-[-12rem] top-[-8rem] h-80 w-80 rounded-full blur-3xl ${orbOneClass}`}
				/>
				<div
					className={`absolute bottom-[-10rem] right-[-8rem] h-96 w-96 rounded-full blur-3xl ${orbTwoClass}`}
				/>
				<div
					className={`absolute inset-x-0 top-20 h-px bg-gradient-to-r from-transparent ${beamClass} to-transparent`}
				/>
			</div>

			<div className='relative mx-auto flex w-full max-w-7xl flex-col gap-6'>
				<section
					className={`rounded-[2rem] border p-6 shadow-2xl backdrop-blur-xl sm:p-8 ${panelClass}`}
				>
					<div className='mb-4 flex justify-end'>
						<button
							type='button'
							onClick={() =>
								setTheme(currentTheme =>
									currentTheme === 'dark' ? 'light' : 'dark',
								)
							}
							aria-label={
								isDark ? "Kun rejimiga o'tish" : "Tun rejimiga o'tish"
							}
							className={`grid h-8 w-8 place-items-center rounded-2xl border transition ${toggleButtonClass}`}
						>
							<ThemeToggleIcon theme={theme} />
						</button>
					</div>

					<form
						className={`rounded-[1.5rem] border p-4 sm:p-5 ${innerPanelClass}`}
						onSubmit={handleSubmit}
					>
						<div className='flex flex-col items-center gap-3 xl:flex-row'>
							<label className='flex-1'>
								<span
									className={`mb-2 block text-xs font-semibold uppercase tracking-[0.18em] ${subTextClass}`}
								>
									Target URL
								</span>
								<div className='flex items-center gap-3 justify-between'>
									<input
										type='url'
										inputMode='url'
										placeholder='https://example.com'
										value={url}
										onChange={event => setUrl(event.target.value)}
										className={`h-14 w-full rounded-2xl border px-4 text-base outline-none transition focus:ring-4 ${inputClass}`}
									/>
									<button
										type='submit'
										disabled={loading || !url.trim()}
										className='h-14 rounded-2xl bg-gradient-to-r from-cyan-300 via-sky-300 to-emerald-300 px-6 text-sm font-bold text-slate-950 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50 xl:min-w-72'
									>
										{loading ? 'Tekshirilmoqda...' : 'Tekshiruvni boshlash'}
									</button>
								</div>
							</label>
						</div>
					</form>
				</section>

				<section className='grid gap-6 xl:grid-cols-[1.45fr_1fr]'>
					<div
						className={`rounded-[2rem] border p-5 shadow-2xl backdrop-blur-xl sm:p-6 ${panelClass}`}
					>
						<div className='mb-5 flex flex-col items-start justify-between gap-3'>
							<div>
								<h2 className={`text-xl font-semibold ${titleClass}`}>
									Saytni ko'rinishi
								</h2>
							</div>
							{/* {previewUrl && (
								<span
									className={`rounded-full border px-3 py-1 text-xs font-medium ${badgeClass}`}
								>
									{previewUrl}
								</span>
							)} */}
						</div>

						<div className={`rounded-[1.6rem] border p-3 ${previewShellClass}`}>
							<div
								className={`flex items-center gap-2 rounded-2xl border px-4 py-3 ${previewTopClass}`}
							>
								<div className='h-3 w-3 rounded-full bg-rose-300/90' />
								<div className='h-3 w-3 rounded-full bg-amber-300/90' />
								<div className='h-3 w-3 rounded-full bg-emerald-300/90' />
								<div
									className={`ml-3 truncate rounded-full px-3 py-1 text-xs ${addressClass}`}
								>
									{previewUrl || 'URL kiritsangiz preview shu yerda chiqadi'}
								</div>
							</div>

							<div
								className={`mt-3 min-h-[26rem] overflow-hidden rounded-[1.3rem] border ${previewBodyClass}`}
							>
								{previewUrl ? (
									<iframe
										title='Website preview'
										src={previewUrl}
										className='h-[26rem] w-full bg-white'
									/>
								) : (
									<EmptyPreview theme={theme} />
								)}
							</div>
						</div>
					</div>

					<div
						className={`rounded-[2rem] border p-5 shadow-2xl backdrop-blur-xl sm:p-6 ${panelClass}`}
					>
						<div className='mb-5'>
							<h2 className={`text-xl font-semibold ${titleClass}`}>
								Tekshiruv natijasi
							</h2>
						</div>

						{!result && !loading && <EmptyResult theme={theme} />}

						{errorResult && (
							<div
								className={`rounded-[1.5rem] border p-4 text-sm ${errorCardClass}`}
							>
								<p
									className={`text-xs font-semibold uppercase tracking-[0.18em] ${errorLabelClass}`}
								>
									Xatolik
								</p>
								<p className='mt-2 leading-7'>{errorResult.error}</p>
							</div>
						)}

						{successResult && (
							<div className='space-y-4'>
								<div className={`rounded-[1.5rem] border p-4 ${statusClass}`}>
									<h3 className='mt-2 text-xl font-semibold'>
										{vulnerabilityDetected
											? 'Clickjacking zaifligi yuqori'
											: 'Clickjacking himoyasi faol'}
									</h3>
									<p className='mt-2 text-sm leading-7 opacity-90'>
										{vulnerabilityDetected
											? 'Saytda `X-Frame-Options` yoki aniq `frame-ancestors` siyosati topilmadi. Bunday holatda iframe orqali ekspluatatsiya xavfi oshadi.'
											: 'Sayt `X-Frame-Options` va/yoki `frame-ancestors` orqali iframe cheklovini belgilagan. Bu clickjacking hujumlarini kamaytiradi.'}
									</p>
								</div>

								<div
									className={`overflow-hidden rounded-[1.5rem] border ${resultTableClass}`}
								>
									<Row theme={theme} label='Sayt' value={successResult.site} />
									<Row theme={theme} label='IP' value={successResult.ip} />
									<Row
										theme={theme}
										label='X-Frame-Options'
										value={successResult.xfo}
										mono
									/>
									<Row
										theme={theme}
										label='Content-Security-Policy (frame-ancestors)'
										value={successResult.csp}
										mono
									/>
								</div>

								<div className='grid gap-3 sm:grid-cols-2'>
									<MetricCard
										theme={theme}
										label='X-Frame-Options'
										value={
											isHeaderNotSet(successResult.xfo)
												? 'Not Set'
												: 'Header topildi'
										}
										tone={isHeaderNotSet(successResult.xfo) ? 'danger' : 'safe'}
									/>
									<MetricCard
										theme={theme}
										label='Content-Security-Policy'
										value={
											isHeaderNotSet(successResult.csp)
												? 'Not Set'
												: 'Header topildi'
										}
										tone={isHeaderNotSet(successResult.csp) ? 'danger' : 'safe'}
									/>
								</div>
							</div>
						)}
					</div>
				</section>
			</div>
		</main>
	)
}

function ThemeToggleIcon({ theme }: { theme: Theme }) {
	if (theme === 'dark') {
		return (
			<svg
				viewBox='0 0 24 24'
				aria-hidden='true'
				className='h-4 w-4'
				fill='none'
				stroke='currentColor'
				strokeWidth='1.8'
				strokeLinecap='round'
				strokeLinejoin='round'
			>
				<circle cx='12' cy='12' r='4' />
				<path d='M12 2v2.2' />
				<path d='M12 19.8V22' />
				<path d='M4.93 4.93l1.56 1.56' />
				<path d='M17.51 17.51l1.56 1.56' />
				<path d='M2 12h2.2' />
				<path d='M19.8 12H22' />
				<path d='M4.93 19.07l1.56-1.56' />
				<path d='M17.51 6.49l1.56-1.56' />
			</svg>
		)
	}

	return (
		<svg
			viewBox='0 0 24 24'
			aria-hidden='true'
			className='h-4 w-4'
			fill='none'
			stroke='currentColor'
			strokeWidth='1.8'
			strokeLinecap='round'
			strokeLinejoin='round'
		>
			<path d='M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z' />
		</svg>
	)
}

function EmptyPreview({ theme }: { theme: Theme }) {
	const isDark = theme === 'dark'
	const boxClass = isDark
		? 'border-white/10 bg-white/6 text-cyan-100'
		: 'border-slate-200 bg-white text-sky-600'
	const titleClass = isDark ? 'text-white' : 'text-slate-900'
	const textClass = isDark ? 'text-slate-400' : 'text-slate-600'

	return (
		<div className='flex h-[26rem] flex-col items-center justify-center gap-4 px-6 text-center'>
			<div
				className={`grid h-16 w-16 place-items-center rounded-3xl border text-2xl ${boxClass}`}
			>
				#
			</div>
			<div>
				<h3 className={`text-lg font-semibold ${titleClass}`}>
					Preview tayyor
				</h3>
				<p className={`mt-2 max-w-md text-sm leading-7 ${textClass}`}>
					URL kiriting. Tashqi sayt iframe ochishga ruxsat bersa,
					ko&apos;rinishi shu yerda yuklanadi.
				</p>
			</div>
		</div>
	)
}

function EmptyResult({ theme }: { theme: Theme }) {
	const isDark = theme === 'dark'
	const wrapperClass = isDark
		? 'border-white/12 bg-slate-950/30'
		: 'border-slate-200/90 bg-white/85'
	const titleClass = isDark ? 'text-white' : 'text-slate-900'
	const textClass = isDark ? 'text-slate-400' : 'text-slate-600'

	return (
		<div
			className={`rounded-[1.5rem] border border-dashed p-5 ${wrapperClass}`}
		>
			<p className='text-xs font-semibold uppercase tracking-[0.18em] text-slate-500'>
				Kutilmoqda
			</p>
			<h3 className={`mt-3 text-lg font-semibold ${titleClass}`}>
				Hali natija yo'q
			</h3>
			<p className={`mt-2 text-sm leading-7 ${textClass}`}>
				Tekshiruvni ishga tushirsangiz, serverdan qaytgan headerlar va xavf
				holati shu yerda ko&apos;rinadi.
			</p>
		</div>
	)
}

function MetricCard({
	theme,
	label,
	value,
	tone,
}: {
	theme: Theme
	label: string
	value: string
	tone: 'safe' | 'danger'
}) {
	const isDark = theme === 'dark'
	const toneClasses =
		tone === 'safe'
			? isDark
				? 'border-emerald-300/20 bg-emerald-300/10 text-emerald-50'
				: 'border-emerald-300/40 bg-emerald-50 text-emerald-700'
			: isDark
				? 'border-rose-300/20 bg-rose-300/10 text-rose-50'
				: 'border-rose-300/40 bg-rose-50 text-rose-700'
	const iconClass =
		tone === 'safe'
			? isDark
				? 'bg-white/10'
				: 'bg-emerald-100'
			: isDark
				? 'bg-white/10'
				: 'bg-rose-100'

	return (
		<div className={`rounded-[1.25rem] border p-4 ${toneClasses}`}>
			<p className='text-[0.7rem] font-semibold tracking-[0.12em] opacity-80'>
				{label}
			</p>
			<div className='mt-3 flex items-center gap-3'>
				<span
					className={`grid h-8 w-8 place-items-center rounded-2xl text-sm font-bold ${iconClass}`}
				>
					{tone === 'safe' ? 'OK' : '!'}
				</span>
				<p className='text-lg font-semibold'>{value}</p>
			</div>
		</div>
	)
}

function Row({
	theme,
	label,
	value,
	mono = false,
}: {
	theme: Theme
	label: string
	value: string
	mono?: boolean
}) {
	const isDark = theme === 'dark'
	const notSet = isHeaderNotSet(value)
	const valueClass = isDark ? 'text-white' : 'text-slate-900'
	const borderClass = isDark ? 'border-white/8' : 'border-slate-200/90'
	const badgeClass = isDark
		? 'border-rose-300/20 bg-rose-300/10 text-rose-100'
		: 'border-rose-300/40 bg-rose-50 text-rose-700'
	const badgeIconClass = isDark ? 'bg-rose-300/20' : 'bg-rose-100'

	return (
		<div
			className={`grid gap-2 border-b px-4 py-3 last:border-b-0 ${borderClass}`}
		>
			<p className='text-xs font-semibold uppercase tracking-[0.18em] text-slate-500'>
				{label}
			</p>
			{notSet ? (
				<div
					className={`inline-flex w-fit items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold ${badgeClass}`}
				>
					<span
						className={`grid h-5 w-5 place-items-center rounded-full text-xs font-bold ${badgeIconClass}`}
					>
						!
					</span>
					<span>Not Set</span>
				</div>
			) : (
				<p
					className={`break-words text-sm leading-7 ${valueClass} ${
						mono ? 'font-mono text-[0.8rem]' : ''
					}`}
				>
					{value}
				</p>
			)}
		</div>
	)
}
