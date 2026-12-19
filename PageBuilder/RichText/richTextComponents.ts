// Since Sanity Studio v5 the Portable Text editor rewrites typed characters
// ("smart typography"): " becomes English curly quotes, -- an em dash. Both
// are wrong for German text, so the plugin is switched off for every rich
// text type. Pasted text from Word or Google Docs keeps its own characters.
//
// The props type lives in sanity v6 (the Studio); the root app still resolves
// sanity 3, whose types do not know `components.portableText`, hence `any`.
const PortableTextPlugins = (props: any) =>
  props.renderDefault({
    ...props,
    plugins: { ...props.plugins, typography: { enabled: false } },
  });

export const richTextComponents: any = {
  portableText: { plugins: PortableTextPlugins },
};
