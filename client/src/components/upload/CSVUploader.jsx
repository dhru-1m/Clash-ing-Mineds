import { useState, useRef } from 'react';
import api from '../../services/api.js';
import { Upload, FileText, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';

export default function CSVUploader({ onUploadComplete }) {
    const [menuFile, setMenuFile] = useState(null);
    const [salesFile, setSalesFile] = useState(null);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);
    const menuRef = useRef();
    const salesRef = useRef();

    const handleUpload = async () => {
        if (!menuFile || !salesFile) {
            setError('Both menu and sales CSV files are required.');
            return;
        }

        setUploading(true);
        setError('');
        setSuccess(false);

        const formData = new FormData();
        formData.append('menuFile', menuFile);
        formData.append('salesFile', salesFile);

        try {
            await api.post('/upload/csv', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            setSuccess(true);
            setTimeout(() => onUploadComplete?.(), 1500);
        } catch (err) {
            setError(err.response?.data?.error || 'Upload failed. Please ensure CSV format is correct.');
        } finally {
            setUploading(false);
        }
    };

    const DropZone = ({ label, file, onFileSet, inputRef, accept = '.csv' }) => (
        <div
            onClick={() => inputRef.current?.click()}
            onDragOver={e => { e.preventDefault(); e.stopPropagation(); }}
            onDrop={e => { e.preventDefault(); e.stopPropagation(); if (e.dataTransfer.files[0]) onFileSet(e.dataTransfer.files[0]); }}
            style={{
                flex: 1, padding: '2rem', textAlign: 'center', cursor: 'pointer',
                borderRadius: 'var(--radius-lg)', border: '2px dashed',
                borderColor: file ? 'var(--success)' : 'var(--border-strong)',
                background: file ? 'var(--success-subtle)' : 'var(--bg-elevated)',
                transition: 'var(--transition)'
            }}
        >
            <input ref={inputRef} type="file" accept={accept} onChange={e => onFileSet(e.target.files[0])} style={{ display: 'none' }} />
            {file ? (
                <>
                    <CheckCircle size={28} color="var(--success)" style={{ marginBottom: '0.5rem' }} />
                    <p style={{ fontWeight: 600, fontSize: 'var(--text-sm)', color: 'var(--success)' }}>{file.name}</p>
                    <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>Click to replace</p>
                </>
            ) : (
                <>
                    <FileText size={28} color="var(--text-muted)" style={{ marginBottom: '0.5rem' }} />
                    <p style={{ fontWeight: 600, fontSize: 'var(--text-sm)', color: 'var(--text-primary)' }}>{label}</p>
                    <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginTop: '0.25rem' }}>Drag & drop or click to browse</p>
                </>
            )}
        </div>
    );

    return (
        <div className="card" style={{ padding: '1.5rem' }}>
            <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-lg)', marginBottom: '1rem' }}>
                Upload CSV Data
            </h3>
            <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
                Upload your menu and sales CSV files. The engine will process and analyze your data automatically.
            </p>

            <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.25rem' }}>
                <DropZone label="Menu CSV" file={menuFile} onFileSet={setMenuFile} inputRef={menuRef} />
                <DropZone label="Sales CSV" file={salesFile} onFileSet={setSalesFile} inputRef={salesRef} />
            </div>

            {error && (
                <div style={{
                    display: 'flex', alignItems: 'center', gap: '0.5rem',
                    padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)',
                    background: 'var(--danger-subtle)', color: 'var(--danger)',
                    fontSize: 'var(--text-sm)', marginBottom: '1rem', border: '1px solid var(--danger)'
                }}>
                    <AlertCircle size={16} /> {error}
                </div>
            )}

            {success && (
                <div style={{
                    display: 'flex', alignItems: 'center', gap: '0.5rem',
                    padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)',
                    background: 'var(--success-subtle)', color: 'var(--success)',
                    fontSize: 'var(--text-sm)', marginBottom: '1rem', border: '1px solid var(--success)'
                }}>
                    <CheckCircle size={16} /> Analysis complete! Redirecting to dashboard...
                </div>
            )}

            <button className="btn btn-primary" onClick={handleUpload} disabled={uploading || !menuFile || !salesFile}
                style={{ width: '100%', opacity: (uploading || !menuFile || !salesFile) ? 0.5 : 1 }}>
                {uploading ? <><Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> Analyzing...</> : <><Upload size={18} /> Run Intelligence Engine</>}
            </button>

            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
    );
}
