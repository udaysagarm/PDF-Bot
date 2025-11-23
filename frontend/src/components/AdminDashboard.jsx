import React, { useState, useEffect } from 'react';
import './AdminDashboard.css';

const AdminDashboard = ({ user }) => {
    const [instruction, setInstruction] = useState('');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState(null);

    useEffect(() => {
        fetchPrompt();
    }, []);

    const fetchPrompt = async () => {
        try {
            const response = await fetch('http://localhost:8000/admin/prompt');
            if (response.ok) {
                const data = await response.json();
                setInstruction(data.instruction);
            } else {
                setMessage({ type: 'error', text: 'Failed to load prompt. Are you admin?' });
            }
        } catch (err) {
            setMessage({ type: 'error', text: 'Error fetching prompt.' });
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        setSaving(true);
        setMessage(null);
        try {
            const response = await fetch('http://localhost:8000/admin/prompt', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ instruction }),
            });

            if (response.ok) {
                setMessage({ type: 'success', text: 'System instruction updated successfully!' });
            } else {
                setMessage({ type: 'error', text: 'Failed to save.' });
            }
        } catch (err) {
            setMessage({ type: 'error', text: 'Error saving prompt.' });
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <div className="spinner"></div>;

    if (!user) {
        return <div className="admin-container glass-panel"><h3>Please log in to access Admin Dashboard.</h3></div>;
    }

    return (
        <div className="admin-container glass-panel">
            <h2>Admin Dashboard</h2>
            <p>Manage the AI System Instruction for all users.</p>

            <div className="form-group">
                <label>System Instruction:</label>
                <textarea
                    value={instruction}
                    onChange={(e) => setInstruction(e.target.value)}
                    rows={10}
                    className="prompt-editor"
                />
            </div>

            <div className="actions">
                <button className="btn-primary" onClick={handleSave} disabled={saving}>
                    {saving ? 'Saving...' : 'Save Changes'}
                </button>
            </div>

            {message && (
                <div className={`message-banner ${message.type}`}>
                    {message.text}
                </div>
            )}
        </div>
    );
};

export default AdminDashboard;
