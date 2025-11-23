import React, { useState } from 'react';
import './FileUpload.css'; // We'll add specific styles if needed, or use inline/global

const FileUpload = ({ onUploadSuccess }) => {
    const [dragActive, setDragActive] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState(null);

    const handleDrag = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.type === "dragenter" || e.type === "dragover") {
            setDragActive(true);
        } else if (e.type === "dragleave") {
            setDragActive(false);
        }
    };

    const handleDrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            handleFile(e.dataTransfer.files[0]);
        }
    };

    const handleChange = (e) => {
        e.preventDefault();
        if (e.target.files && e.target.files[0]) {
            handleFile(e.target.files[0]);
        }
    };

    const handleFile = async (file) => {
        if (file.type !== 'application/pdf') {
            setError('Please upload a PDF file.');
            return;
        }

        setUploading(true);
        setError(null);

        const formData = new FormData();
        formData.append('file', file);

        try {
            const response = await fetch('http://localhost:8000/upload', {
                method: 'POST',
                body: formData,
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.detail || 'Upload failed');
            }

            const data = await response.json();
            onUploadSuccess(data.filename);
        } catch (err) {
            setError(err.message);
        } finally {
            setUploading(false);
        }
    };

    return (
        <div
            className={`upload-container glass-panel ${dragActive ? 'drag-active' : ''}`}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
        >
            <input
                type="file"
                id="file-upload"
                multiple={false}
                accept=".pdf"
                onChange={handleChange}
                style={{ display: 'none' }}
            />
            <label htmlFor="file-upload" className="upload-label">
                {uploading ? (
                    <div className="spinner-container">
                        <div className="spinner"></div>
                        <p className="upload-text">Analyzing document...</p>
                    </div>
                ) : (
                    <div className="upload-content">
                        <div className="icon-container">
                            <span className="upload-icon">📄</span>
                        </div>
                        <div className="text-container">
                            <p className="upload-text">
                                Drag & Drop your PDF here or <span className="browse-btn">Browse</span>
                            </p>
                            <p className="upload-subtext">Supported format: PDF</p>
                        </div>
                        {error && (
                            <div className="error-message">
                                <span>⚠️</span> {error}
                            </div>
                        )}
                    </div>
                )}
            </label>
        </div>
    );
};

export default FileUpload;
