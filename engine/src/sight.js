(() => {
	const said = (name) => document.querySelector(`meta[property="${name}"], meta[name="${name}"]`)?.content ?? '';
	const inside = () => { try { return JSON.parse(document.getElementById('__UNIVERSAL_DATA_FOR_REHYDRATION__')?.textContent ?? '{}').__DEFAULT_SCOPE__ ?? {}; } catch { return {}; } };
	const tiktok = inside();
	const wide = window.ytInitialData?.header?.pageHeaderRenderer?.content?.pageHeaderViewModel?.banner?.imageBannerViewModel?.image?.sources ?? [];
	return {
		name: String(tiktok['webapp.user-detail']?.userInfo?.user?.nickname ?? said('og:title')).slice(0, 120),
		image: String(tiktok['webapp.user-detail']?.userInfo?.user?.avatarLarger ?? tiktok['webapp.video-detail']?.itemInfo?.itemStruct?.video?.cover ?? said('og:image')),
		banner: String([...wide].sort((a, b) => (b.width ?? 0) - (a.width ?? 0))[0]?.url ?? '')
	};
})()
