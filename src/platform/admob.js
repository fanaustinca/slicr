// Rewarded ads for the Android app (Google AdMob). One ad unit per kind of reward, so AdMob itself reports how often each one is used and what it earns.
// These are Google's public TEST units: they always show a demo ad and never earn anything. Before a store release, put the real ones here and the
// real app id in android/app/src/main/res/values/strings.xml. Never tap your own real ads: use test units or a registered test device.
import { AdMob, RewardAdPluginEvents as E } from '@capacitor-community/admob';
const TEST = 'ca-app-pub-3940256099942544/5224354917';
const UNITS = { undo: TEST, item: TEST, continue: TEST };
const ready = new Map(), loading = new Set(); let on = false, retry = 0, P = null, finish = null, why = 'Starting';
const warn = (e) => { why = String(e?.message || e).slice(0, 120); console.warn('AdMob', why); };

async function load(id) {
  if (!on || ready.has(id) || loading.has(id)) return;
  loading.add(id);
  try { await AdMob.prepareRewardVideoAd({ adId: id, immersiveMode: true }); why = ''; ready.set(id, setTimeout(() => { ready.delete(id); load(id); }, 50 * 60000)); /* a loaded ad goes stale after an hour */ P.onrewards?.(); }
  catch (e) { warn(e); clearTimeout(retry); retry = setTimeout(loadAll, 60000); } // offline or nothing to show: ask again later
  loading.delete(id);
}
export const loadAll = () => { for (const id of new Set(Object.values(UNITS))) load(id); };

/** Runs beside the game, which never waits for it. */
export async function start(platform) {
  P = platform;
  try {
    let info = null; try { info = await AdMob.requestConsentInfo(); if (info.status === 'REQUIRED' && info.isConsentFormAvailable) info = await AdMob.showConsentForm(); } catch (e) { warn(e); }
    if (info?.privacyOptionsRequirementStatus === 'REQUIRED') P.privacy = () => AdMob.showPrivacyOptionsForm().catch(warn);
    if (!info?.canRequestAds) { why = 'Waiting for the ad privacy answer'; setTimeout(start, 120000, platform); return; } // without an answer about consent there are no ads
    if (on) return;
    let earned = false, seen = false;
    await AdMob.addListener(E.Showed, () => { seen = true; }); await AdMob.addListener(E.Rewarded, () => { earned = true; });
    await AdMob.addListener(E.Dismissed, () => finish?.(earned)); await AdMob.addListener(E.FailedToShow, () => finish?.(false));
    P.reward = (kind) => new Promise((done) => {
      const id = UNITS[kind]; if (!ready.has(id)) { done(false); return; } clearTimeout(ready.get(id)); ready.delete(id);
      earned = seen = false; const late = setTimeout(() => { if (!seen) finish?.(false); }, 10000);
      finish = (ok) => { finish = null; clearTimeout(late); done(ok); P.onrewards?.(); load(id); };
      AdMob.showRewardVideoAd({ adId: id }).catch((e) => { warn(e); if (!seen) finish?.(false); });
    });
    await AdMob.initialize(); on = true; addEventListener('online', loadAll); loadAll();
  } catch (e) { warn(e); }
}
export const isReady = (kind) => ready.has(UNITS[kind]);
/** For Settings: what the ads are doing, so a phone that never gets one says why. */
export const adState = () => (ready.size ? 'Ready' : loading.size ? 'Loading' : why ? `Not available: ${why}` : 'Loading');
