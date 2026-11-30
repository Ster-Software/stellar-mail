// The Mail extension's icon in the activity bar: Apple Mail's own app icon (icon.png, the same as in the extension
// list), with a dot while there is unread mail in the inboxes (the count comes from main.mjs). Stellar serves the
// extension's own files, so the logo is the file next to this one.

const LOGO = new URL('./icon.png', import.meta.url).href;

export default function MailIcon({ state }) {
  return (
    <span className="relative inline-flex">
      <img src={LOGO} alt="" draggable={false} className="size-5 rounded-[5px] object-cover" />
      {state?.unread > 0 && <span className="absolute -top-0.5 -right-0.5 size-[7px] rounded-full bg-primary ring-2 ring-sidebar" />}
    </span>
  );
}
