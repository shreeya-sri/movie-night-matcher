import { useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";

function inviteUrl(code) {
  const url = new URL(window.location.pathname, window.location.origin);
  url.searchParams.set("room", code);
  url.hash = "rooms";
  return url.toString();
}

function makeQrFile(canvas, code) {
  const output = document.createElement("canvas");
  output.width = 720;
  output.height = 720;
  const context = output.getContext("2d");
  if (!context) throw new Error("Canvas is unavailable.");
  context.imageSmoothingEnabled = false;
  context.drawImage(canvas, 0, 0, output.width, output.height);
  const bytes = Uint8Array.from(atob(output.toDataURL("image/png").split(",")[1]), (char) => char.charCodeAt(0));
  return new File([bytes], "reelmatch-room-" + code + ".png", { type: "image/png" });
}

function downloadFile(file) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function RoomInvite({ code }) {
  const qr = useRef(null);
  const linkInput = useRef(null);
  const [message, setMessage] = useState("");
  const [showLink, setShowLink] = useState(false);
  const url = inviteUrl(code);

  async function copyLink() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(url);
      setMessage("Invite link copied.");
    } catch {
      setShowLink(true);
      setMessage("Select and copy the invite link below.");
    }
  }

  async function shareQr() {
    try {
      const canvas = qr.current?.querySelector("canvas");
      if (!canvas) throw new Error("QR code is unavailable.");
      const file = makeQrFile(canvas, code);
      if (navigator.canShare?.({ files: [file] }) && navigator.share) {
        await navigator.share({ files: [file], title: "ReelMatch room invite", text: "Join my ReelMatch room." });
        setMessage("QR code shared.");
      } else {
        downloadFile(file);
        setMessage("QR code downloaded so you can share it.");
      }
    } catch (error) {
      if (error.name !== "AbortError") setMessage("Could not share the QR code. Try copying the invite link.");
    }
  }

  return (
    <section className="room-invite" aria-label="Invite friends">
      <h2>Invite Friends</h2>
      <div className="invite-qr" ref={qr}>
        <QRCodeCanvas value={url} size={200} marginSize={4} level="M" title="Scan to join this ReelMatch room" />
      </div>
      <p className="room-description">Scan to open the join form, or share the link.</p>
      <div className="invite-actions">
        <button className="room-primary" type="button" onClick={copyLink}>Copy Invite Link</button>
        <button className="room-secondary" type="button" onClick={shareQr}>Share QR Code</button>
      </div>
      {showLink && <label className="invite-link-label">Invite link
        <input ref={linkInput} value={url} readOnly onFocus={(event) => event.target.select()} />
      </label>}
      {message && <p className="room-description" role="status">{message}</p>}
    </section>
  );
}

export default RoomInvite;
