import { useRef, useState } from 'react';
import { api } from '../lib/api';

async function preparePhoto(file) {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) throw Error('Choose a JPG, PNG, or WebP image up to 5 MB.');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = () => reject(Error('Unable to read this image. Choose another photo.')); image.src = url; });
    if (!image.naturalWidth || !image.naturalHeight) throw Error('Unable to read this image.');
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 512 / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw Error('Unable to prepare this photo.');
    return blob;
  } finally { URL.revokeObjectURL(url); }
}

export default function ProfilePhoto({ user, onSaved }) {
  const input = useRef(null);
  const [uploadedUrl, setUploadedUrl] = useState('');
  const [failedUrl, setFailedUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const url = uploadedUrl || user.profileImageUrl;
  const initials = user.name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  async function upload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const photo = await preparePhoto(file);
      const body = new FormData(); body.append('file', photo, 'profile.png');
      const updated = await api('/auth/me/photo', { method: 'POST', body });
      setUploadedUrl(updated.profileImageUrl); setFailedUrl('');
      setMessage('Profile photo saved.'); onSaved?.();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); if (input.current) input.current.value = ''; }
  }
  return <div className="profile-photo">
    {url && failedUrl !== url ? <img src={url} alt={`${user.name}'s profile photo`} className="myPic" onError={() => setFailedUrl(url)} /> : <div className="myPic profile-photo-placeholder" role="img" aria-label={`${user.name}'s profile image placeholder`}>{initials}</div>}
    <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Choose profile image" hidden onChange={upload} disabled={busy} />
    <button onClick={() => input.current?.click()} disabled={busy}>{busy ? 'Saving photo…' : 'Change photo'}</button>
    <small>JPG, PNG or WebP · up to 5 MB</small>
    {error && <p className="error" role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
  </div>;
}
