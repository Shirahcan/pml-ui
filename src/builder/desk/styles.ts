/**
 * The desk's own look (Growth for the admin, 2026-12-29). Plain CSS with its own names, so it is the same in a product on
 * any Tailwind, and so the panel stands beside the page by the room the DESK has, not by the size of the window.
 */
export const DESK_STYLES = `
.pd{container-type:inline-size;--pd-line:#E6E8F4;--pd-edge:#8A93AD;--pd-soft:#59617A;--pd-ink:#1B2140;--pd-blue:#4361EE;--pd-dark:#2F47BD;--pd-pale:#EEF1FE;color:var(--pd-ink);font-size:16px;line-height:1.5}
.pd *,.pd *::before,.pd *::after{box-sizing:border-box}
.pd-desk{display:grid;grid-template-columns:minmax(0,1fr) 350px;align-items:start}
.pd-zone{padding:22px;min-width:0}
.pd-paper{position:relative;background:var(--site-bg,#fff);border-radius:16px;padding:26px 10px;box-shadow:0 6px 20px rgba(60,64,140,.06);max-width:1024px;margin:0 auto}
.pd-paper.pd-letter{max-width:640px}
.pd-paper.pd-phone{max-width:400px}
.pd-side{position:sticky;top:0;max-height:calc(100dvh - var(--shell-top-bar-h,0px));min-height:calc(100dvh - var(--shell-top-bar-h,0px));overflow-y:auto;background:#fff;border-left:1px solid var(--pd-line);padding:14px 20px 40px;min-width:0}
.pd-kinds{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(max-content,1fr);gap:4px;background:#F1F3FB;border-radius:14px;padding:4px;margin-bottom:16px}
.pd-kinds button{border:0;background:none;min-height:44px;border-radius:11px;font-weight:600;font-size:15px;color:var(--pd-soft);padding:0 9px;cursor:pointer;white-space:nowrap}
.pd-kinds [aria-pressed=true]{background:#fff;color:var(--pd-dark);box-shadow:0 1px 4px rgba(40,44,110,.14)}
.pd h2.pd-h{font-size:20px;line-height:1.25;font-weight:700;margin:0;text-wrap:balance}
.pd-sub{color:var(--pd-soft);margin:4px 0 0;font-size:15px}
.pd-lab{font-weight:600;margin:16px 0 6px;font-size:15px}
.pd-chips{display:flex;flex-wrap:wrap;gap:8px}
.pd-chips button{border:1px solid var(--pd-edge);background:#fff;border-radius:99px;min-height:44px;padding:0 16px;font-weight:600;font-size:15px;color:var(--pd-ink);cursor:pointer}
.pd-chips [aria-pressed=true]{background:var(--pd-pale);border-color:var(--pd-blue);color:var(--pd-dark)}
.pd-rows{margin-top:14px;border-top:1px solid var(--pd-line)}
.pd-row{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;border-bottom:1px solid var(--pd-line);padding:10px 0}
.pd-row>div{flex:1 1 150px;min-width:0}.pd-row b{display:block;font-weight:600;font-size:15px;overflow-wrap:anywhere}.pd-row span.pd-s{display:block;color:var(--pd-soft);font-size:14px;overflow-wrap:anywhere}
.pd-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px;align-items:center}
.pd-btn{border:1px solid var(--pd-edge);background:#fff;color:var(--pd-ink);border-radius:99px;min-height:44px;padding:0 18px;font-weight:600;font-size:15px;cursor:pointer}
.pd-btn.pd-go{background:var(--pd-blue);border-color:var(--pd-blue);color:#fff}
.pd-btn:disabled{opacity:.5;cursor:default}
.pd-txt{border:0;background:none;color:var(--pd-dark);font-weight:600;font-size:15px;min-height:44px;padding:0 6px;cursor:pointer;text-align:left}
.pd-txt:hover{text-decoration:underline}
.pd-ic{border:0;background:none;width:44px;height:44px;border-radius:12px;color:var(--pd-soft);font-size:20px;cursor:pointer;flex:none}
.pd-ic:hover:not(:disabled){background:var(--pd-pale);color:var(--pd-dark)}.pd-ic:disabled{opacity:.35;cursor:default}
.pd-say{background:var(--pd-pale);border-radius:16px;padding:12px 16px;margin:14px 0 0;font-size:15px}.pd-say b{display:block}
.pd-say.pd-warn{background:#FFF4E0;color:#6B4300}.pd-say.pd-ok{background:#E4F6EC;color:#14532D}
.pd-bar{max-width:1024px;margin:0 auto 14px;display:grid;gap:10px}.pd-bar:empty{display:none}.pd-bar .pd-say{margin:0}
.pd-field{width:100%;border:1px solid var(--pd-edge);border-radius:14px;min-height:48px;padding:10px 14px;font:inherit;background:#fff;color:inherit}
textarea.pd-field{min-height:96px;resize:vertical}
.pd-more{margin-top:18px;border-top:1px solid var(--pd-line)}
.pd-more>summary{cursor:pointer;min-height:48px;display:flex;align-items:center;font-weight:600;color:var(--pd-dark);list-style:none}.pd-more>summary::-webkit-details-marker{display:none}.pd-more>summary::before{content:'+';margin-right:8px}.pd-more[open]>summary::before{content:'\\2212'}
.pd-plus{display:block;margin:0 auto;border:1px dashed #9AA8E8;background:#fff;color:var(--pd-dark,#2F47BD);border-radius:99px;min-height:44px;padding:0 18px;font-weight:600;font-size:15px;font-family:Inter,Arial,sans-serif;cursor:pointer;white-space:nowrap}
.pd-bone{background:#E9ECF7;border-radius:10px;height:16px;margin:12px 0}
@media (prefers-reduced-motion:no-preference){.pd-bone{animation:pd-b 1.4s ease-in-out infinite}@keyframes pd-b{50%{opacity:.5}}}
.pd :is(button,summary,input,textarea,[tabindex]):not([data-pml-writing] *,[data-pml-section]):focus-visible{outline:3px solid var(--pd-blue);outline-offset:2px}
@container (max-width:900px){
.pd-desk{grid-template-columns:minmax(0,1fr)}
.pd-zone{padding:16px;max-height:520px;overflow:auto}
.pd-side{position:relative;max-height:none;min-height:60dvh;border-left:0;border-radius:24px 24px 0 0;box-shadow:0 -10px 30px rgba(40,44,110,.12)}
}
@container (max-width:560px){
.pd-zone{padding:12px;max-height:min(380px,52dvh)}
.pd-paper{padding:14px 0}
.pd-side{padding:14px 16px 40px}
}
`;

/** On the page: what can be pressed, what is chosen, and the room under it for "Add something here". */
export const DESK_PAGE_STYLES = `
[data-pml-canvas]{--pml-select:#4361EE}
[data-pml-section]{border-radius:14px}
[data-pml-section].group{outline-offset:4px}
[data-pml-hover]:not([data-pml-selected]):not([data-pml-writing-in]){outline:2px solid #C9D3FB;outline-offset:6px;border-radius:8px}
[data-pml-selected]{outline:2px solid #4361EE;outline-offset:6px;border-radius:8px}
[data-pml-room]{margin-bottom:72px !important}
[data-pml-guide]::after{content:'Goes here: ' attr(data-pml-guide);display:block;margin:8px 0 10px;border-left:3px solid #C9D3FB;padding:0 0 0 12px;color:#59617A;font:400 14px/1.5 Inter,Arial,sans-serif;letter-spacing:0;text-transform:none;text-align:left}
[data-pml-beside]{position:relative;border-radius:10px;margin-top:46px !important;margin-bottom:12px !important;outline-offset:8px}
[data-pml-beside=was]{outline:2px dashed #C2934A}
[data-pml-beside=will]{outline:2px solid #2E9A68}
[data-pml-beside]::before{content:attr(data-pml-beside-says);position:absolute;left:-8px;top:-32px;border-radius:99px;padding:2px 11px;font:600 13px/1.5 Inter,Arial,sans-serif;letter-spacing:0;text-transform:none;white-space:nowrap}
[data-pml-beside=was]::before{background:#FFF0D2;color:#744600}
[data-pml-beside=will]::before{background:#E4F6EC;color:#14603F}
`;

/** Where the panel's parts are drawn outside the desk (a window): the same names, the same look. */
export const DESK_WINDOW_STYLES = `
.pdw{--pd-line:#E6E8F4;--pd-edge:#8A93AD;--pd-soft:#59617A;--pd-ink:#1B2140;--pd-blue:#4361EE;--pd-dark:#2F47BD;--pd-pale:#EEF1FE;color:var(--pd-ink);font-size:16px}
.pdw-adds{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:14px}
.pdw-adds button{border:1px solid var(--pd-line);background:#fff;border-radius:16px;min-height:72px;padding:10px 12px;text-align:left;cursor:pointer;color:inherit;font:inherit}
.pdw-adds button:hover:not(:disabled){border-color:var(--pd-blue);background:var(--pd-pale)}.pdw-adds button:disabled{opacity:.5;cursor:default}
.pdw-adds b{display:block;font-weight:600;overflow-wrap:anywhere}.pdw-adds span{display:block;color:var(--pd-soft);font-size:14px}
.pdw-foot{display:flex;flex-wrap:wrap;gap:4px 14px;padding:10px 0 4px}
.pdw .pd-txt{border:0;background:none;color:var(--pd-dark);font-weight:600;font-size:15px;min-height:44px;padding:0 6px;cursor:pointer}
.pdw .pd-field{width:100%;border:1px solid var(--pd-edge);border-radius:14px;min-height:48px;padding:10px 14px;font:inherit;background:#fff;color:inherit}
.pdw :is(button,input):focus-visible{outline:3px solid var(--pd-blue);outline-offset:2px}
@media (max-width:560px){.pdw-adds{grid-template-columns:repeat(2,minmax(0,1fr))}}
`;
