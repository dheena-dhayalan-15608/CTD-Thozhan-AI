/* What the team's chat window wears: the site's colours, fonts and mark, in the theme of the moment. The widget names its
   colours in variables (--siqcw-...), so most of this is giving those the site's own. Should Zoho rename them, the chat
   still works and only looks like Zoho's again. */
const FONT = "https://fonts.googleapis.com/css2?family=Anek+Tamil:wdth,wght@100..125,400..700&family=Mukta+Malar:wght@400;600;700&display=swap";

export function look(site, origin) {
  const c = k => site.getPropertyValue("--" + k).trim();
  const [surface, raised, ink, muted, line, edge, accent, onAccent, soft, bad] = ["surface", "raised", "ink", "muted", "line", "line-strong", "accent", "accent-ink", "accent-soft", "bad"].map(c);
  const colours = {
    [surface]: "primary-bg primary-bg1 primary-bg2 header-bg dialog-hdr-bg dialog-cont-bg editor-bg drivenbysiq-bg bg-fc",
    [raised]: "input-bg textarea-bg dropdown-cont-bg agent-bubble-bg voice-note-cont-bg message-action-bg more-option-menu-bg widget-slot-bg article-widget-bg callhomepage-section-bg resource-feedback-cont-bg inner-popup-close-bg carousal-arrow-bg arrow-bg tag-bg call-only-btn-bg black-blur-bg1",
    [soft]: "listitem-hover-bg homelist-hover-bg composer-icon-hover-bg options-hover-bg callhomepage-section-hover-bg dropdown-listdiv-bg-hover dropdown-listdiv-sel-bg grdient-hover-bg hover-type1-bg hover-type1-active-bg header-icons-hover-bg search-bg input-focus-bg cancel-button-bg cancel-button-hover-bg gray-button-bg-hover banner-bg comment-wrap-bg newmessage-bg tag-hover-bg arrow-hover-bg disable-bg",
    [accent]: "button-bg newchat-btn-bg custom-blue-bg hover-type2-bg hover-type2-active-bg widget-footer-bg primary-blue custom-text custom-icon custom-blue common-link-custom common-link custom-dark-text custom-dark-icon custom-blue-border composer-focus-border composer-icon-focus-theme tag-active-bg tag-active-border",
    [ink]: "primary common common-dark secondary typearea-text agent-msg-text text-color2 text-color4 text-color5 text-color6 text-color7 title-user-name tag-text tag-text1 tag-hover composer-icon-sel search-close-icon",
    [muted]: "text-color8 text-color9 text-colorA text-colorC info-message-text text-dark-color6 text-dark-color7 text-dark-color8 faqarticle-desc call-head-icon star-rating-icon scrollbar-bg",
    [line]: "divider-bg border-color-d border-color-e border-color-e1 border-color-e2 border-color-e3 border-color-e8 border-color-f2 info-bar-border commentdiv-border location-footer-boreder popup-edit-footer-border",
    [edge]: "tag-border widget-slot-border border-color-c border-color-f border-color-trans custom-border button-border",
    [bad]: "error"
  };
  const names = n => (/-color/.test(n) || /(-hover|-bg1|-hover-bg|sel-bg|search-bg|btn-bg|banner-bg|cont-bg|menu-bg|action-bg|section-bg|button-bg|scrollbar-bg|drivenbysiq-bg|info-bar-border|border-color)$/.test(n) ? [n, n + "-color"] : [n + "-color", n]);
  const vars = Object.entries(colours).flatMap(([v, list]) => list.split(" ").flatMap(names).map(n => `--siqcw-${n}:${v}!important`)).join(";");
  const leaf = "1.25rem .5rem 1.25rem .5rem";
  return `@import url("${FONT}");
:root,:root [theme]{${vars};--siqcw-visitor-bubble-gradient-color:${soft}!important;--siqcw-common-radius:14px!important;--siqcw-header-shadow:none!important;--siqcw-footer-box-shadow-bg:none!important}
html,body,#app,#app *:not([class*="siqico"]):not(em){font-family:"Mukta Malar",system-ui,sans-serif!important}
body{padding:0!important;background:${surface}!important;color:${ink}!important}
#app,#siq-embed-home,#embed_cont{inset:0!important;width:100%!important;height:100%!important;border-radius:0!important;box-shadow:none!important;background:${surface}!important}
.siqcw-header::after{display:none!important}
.siqcw-header{background:${surface}!important;color:${ink}!important;border-bottom:1px solid ${line}}
.header-title,.home-title,.font16.fw600{font-family:"Anek Tamil","Mukta Malar",sans-serif!important;font-stretch:108%;color:${ink}!important}
/* the first screen: a short greeting, then what can be done */
.home-header-wrap,.home-header-wrap .siqcw-header,.brand-detl-wrap{height:auto!important;min-height:0!important;position:relative!important}
.callhome-wrap{height:auto!important;justify-content:flex-start!important}.callhome-wrap>*{flex:none!important;height:auto!important;min-height:0!important;margin:0!important;top:0!important}
.home-header-wrap>.siqcw-header{display:none!important}
.brand-detl-wrap{inset:auto!important;transform:none!important;width:100%!important;padding:0!important;color:${ink}!important}.brand-detl-wrap>div{height:auto!important;padding:20px 20px 12px!important;gap:14px}
.home-title{font-size:24px!important;line-height:1.25!important}.home-desc{font-weight:400!important;color:${muted}!important;margin-top:2px!important}
.call-home-wrap,.home-option-wrap{position:static!important;margin:0!important;top:auto!important;transform:none!important}
.home-icon-optns,.home-widget{background:${raised}!important;border:1px solid ${edge}!important;border-radius:${leaf}!important;box-shadow:none!important}
.home-icon-optns:hover{border-color:${accent}!important;background:${soft}!important}
.circle-btns{background:${soft}!important;color:${accent}!important}
/* articles are not used here: only the sample that comes with the widget is there */
.home-widget:not(:has(.siqico-chat-queue)),.footer-tab:has(.siqico-faqarticle){display:none!important}
.siqcw-tab-cont,.siqcw-tab-par{background:${surface}!important}.siqcw-tab-cont{border-top:1px solid ${line}}
.siqcw-tab-par{justify-content:space-evenly!important}.tab-footer-sel{display:none!important}
.footer-tab,.footer-tab *{color:${muted}!important}.footer-tab.sel,.footer-tab.sel *{color:${accent}!important}
/* the mark, in place of the pictures that come with the widget */
.widget_online,.widget_offline{width:88px!important;height:88px!important;margin:auto;background:url("${origin}/logo-mark.svg") center/contain no-repeat!important}
/* the page has its own way to close the chat */
.chat-win-close{display:none!important}
.siqcw-textarea-cont{background:${raised}!important;border-top:1px solid ${line}!important}
textarea,input{color:${ink}!important;caret-color:${accent}}::placeholder{color:${muted}!important;opacity:1}
.siqico-send{color:${onAccent}!important;background:${accent}!important}
[class*="newchat"] ,.siqcw-btn,.primary-btn{color:${onAccent}!important}
:focus-visible{outline:2px solid ${accent}!important;outline-offset:2px}
::selection{background:${accent};color:${onAccent}}
*{scrollbar-color:${edge} transparent;scrollbar-width:thin}`;
}
