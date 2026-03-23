import { h as head } from "../../chunks/index.js";
import { I as Icon } from "../../chunks/Icon.js";
function _layout($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    let { children } = $$props;
    head("12qhfyh", $$renderer2, ($$renderer3) => {
      $$renderer3.title(($$renderer4) => {
        $$renderer4.push(`<title>PromptClinic — Klinik Prompt-mu</title>`);
      });
    });
    $$renderer2.push(`<div class="layout svelte-12qhfyh"><a href="#main-content" class="skip-link">Skip to main content</a> <header class="layout-header svelte-12qhfyh"><a href="/" class="logo svelte-12qhfyh"><span class="logo-icon svelte-12qhfyh">`);
    Icon($$renderer2, { name: "stethoscope", size: 20 });
    $$renderer2.push(`<!----></span> <span class="logo-text svelte-12qhfyh">PromptClinic</span></a> <button class="theme-toggle" aria-label="Toggle dark mode">`);
    {
      $$renderer2.push("<!--[-1-->");
      Icon($$renderer2, { name: "moon", size: 18 });
    }
    $$renderer2.push(`<!--]--></button></header> <main id="main-content" class="layout-main svelte-12qhfyh">`);
    children($$renderer2);
    $$renderer2.push(`<!----></main> <footer class="layout-footer svelte-12qhfyh"><p>Dibuat dengan `);
    Icon($$renderer2, { name: "coffee", size: 14 });
    $$renderer2.push(`<!----> dan rasa penasaran. Bukan produk komersial.</p></footer></div>`);
  });
}
export {
  _layout as default
};
