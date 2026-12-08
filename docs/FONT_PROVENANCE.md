<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
# PDF font provenance

Manrope Latin text comes from the installed `@fontsource/manrope` package (https://fontsource.org/fonts/manrope). The local PDF faces merge the working Latin cmap with the Latin-ext rupee glyph and are stored with truthful `.ttf` filenames. Noto Sans Kannada and Noto Sans Devanagari were copied from the sandbox's installed Noto fonts into `server/mantapa/fonts/`; published containers do not depend on `/usr/share/fonts` being present. Noto font source: https://github.com/notofonts/indic, SIL Open Font License.

The font loader embeds the local faces with `@pdf-lib/fontkit`. Font coverage and valid PDF pagination were smoke-tested. Native-language shaping and extraction should still be reviewed by a Kannada/Hindi reader; font embedding alone is not a language-quality certification.
