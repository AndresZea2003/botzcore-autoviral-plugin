(() => {
	const said = (name) => document.querySelector(`meta[property="${name}"], meta[name="${name}"]`)?.content ?? '';
	const inside = () => { try { return JSON.parse(document.getElementById('__UNIVERSAL_DATA_FOR_REHYDRATION__')?.textContent ?? '{}').__DEFAULT_SCOPE__ ?? {}; } catch { return {}; } };
	const tiktok = inside();
	const wide = window.ytInitialData?.header?.pageHeaderRenderer?.content?.pageHeaderViewModel?.banner?.imageBannerViewModel?.image?.sources ?? [];
	// Los videos que la página de un canal enseña a cualquiera: su enlace y su título.
	const videos = new Map();
	const add = (link, title) => { const name = String(title ?? '').replace(/\s+/g, ' ').trim().slice(0, 300); if (link && name && videos.size < 60 && !videos.has(link)) videos.set(link, name); };
	const words = (of) => of?.content ?? of?.simpleText ?? of?.runs?.map((one) => one.text).join('');
	const walk = (one, deep) => {
		if (!one || typeof one !== 'object' || deep > 24) return;
		const short = one.shortsLockupViewModel, long = one.videoRenderer ?? one.gridVideoRenderer, lock = one.lockupViewModel;
		if (short) add(/([\w-]{11})$/.exec(short.entityId ?? '')?.[1] && `https://www.youtube.com/shorts/${/([\w-]{11})$/.exec(short.entityId)[1]}`, words(short.overlayMetadata?.primaryText));
		else if (long) add(long.videoId && `https://www.youtube.com/watch?v=${long.videoId}`, words(long.title));
		else if (lock) { if (/VIDEO/.test(lock.contentType ?? '')) add(`https://www.youtube.com/watch?v=${lock.contentId}`, words(lock.metadata?.lockupMetadataViewModel?.title)); }
		else for (const part of Object.values(one)) walk(part, deep + 1);
	};
	if (location.hostname.endsWith('youtube.com') && location.pathname.startsWith('/@')) walk(window.ytInitialData?.contents, 0);
	if (location.hostname.endsWith('tiktok.com')) for (const one of document.querySelectorAll('a[href*="/video/"]')) add(one.href.split('?')[0], one.querySelector('img')?.alt || one.title);
	return {
		name: String(tiktok['webapp.user-detail']?.userInfo?.user?.nickname ?? said('og:title')).slice(0, 120),
		image: String(tiktok['webapp.user-detail']?.userInfo?.user?.avatarLarger ?? tiktok['webapp.video-detail']?.itemInfo?.itemStruct?.video?.cover ?? said('og:image')),
		banner: String([...wide].sort((a, b) => (b.width ?? 0) - (a.width ?? 0))[0]?.url ?? ''),
		videos: [...videos].map(([link, title]) => ({ link, title }))
	};
})()
