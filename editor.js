import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import DragHandle from "@tiptap/extension-drag-handle";
import { Placeholder } from "@tiptap/extensions";

const KEY = "newtab-notes";
let saved;
try { saved = JSON.parse(localStorage.getItem(KEY)); } catch {}

new Editor({
  element: document.getElementById("editor"),
  extensions: [
    StarterKit.configure({
      heading: false, bold: false, italic: false, strike: false, underline: false, code: false,
      codeBlock: false, blockquote: false, bulletList: false, orderedList: false, listItem: false,
      listKeymap: false, horizontalRule: false,
      link: { openOnClick: true, autolink: true },
    }),
    DragHandle.configure({
      render() {
        const el = document.createElement("div");
        el.className = "handle";
        el.textContent = "⋮⋮";
        return el;
      },
    }),
    Placeholder.configure({ placeholder: "Type here. Paste or type a URL to make a link" }),
  ],
  content: saved || "",
  onUpdate: ({ editor }) => {
    try { localStorage.setItem(KEY, JSON.stringify(editor.getJSON())); } catch {}
  },
});
