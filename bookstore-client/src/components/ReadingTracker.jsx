import React, { Component } from 'react';

class ReadingTracker extends Component {
    constructor(props) {
        super(props);
        this.autoSaveTimer = null;
        this.state = {
            currentPage: 1,
            totalPages: 1,
            pages: [],
            coverImage: '',
            previewLink: '',
            downloadProgress: 0,
            downloading: false,
            saveStatus: '',
            error: ''
        };
    }

    componentDidMount() {
        try {
            const saved = localStorage.getItem(`reading_pos_${this.props.bookId}`);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (parsed && parsed.page) {
                    this.setState({
                        currentPage: parsed.page,
                        saveStatus: `Restored page ${parsed.page} from localStorage`
                    });
                }
            }
        } catch (_) {}
    }

    componentDidUpdate(prevProps, prevState) {
        if (prevProps.bookId !== this.props.bookId) {
            clearTimeout(this.autoSaveTimer);
            let restoredPage = 1;
            try {
                const saved = localStorage.getItem(`reading_pos_${this.props.bookId}`);
                if (saved) restoredPage = JSON.parse(saved).page || 1;
            } catch (_) {}
            this.setState({
                currentPage: restoredPage,
                pages: [],
                previewLink: '',
                downloadProgress: 0,
                saveStatus: ''
            });
            return;
        }

        if (prevState.currentPage !== this.state.currentPage) {
            clearTimeout(this.autoSaveTimer);
            this.setState({ saveStatus: 'Auto-saving reading position...' });

            this.autoSaveTimer = setTimeout(() => {
                const payload = {
                    page: this.state.currentPage,
                    updatedAt: new Date().toISOString()
                };
                localStorage.setItem(`reading_pos_${this.props.bookId}`, JSON.stringify(payload));
                this.setState({
                    saveStatus: `Saved position: Page ${this.state.currentPage} of ${this.state.totalPages}`
                });
                if (this.props.onReadingTrack) {
                    this.props.onReadingTrack(this.props.bookId, this.state.currentPage);
                }
            }, 800);
        }
    }

    componentWillUnmount() {
        clearTimeout(this.autoSaveTimer);
    }

    handleDownloadPreview = () => {
        this.setState({ downloading: true, downloadProgress: 0, error: '' });

        const xhr = new XMLHttpRequest();
        xhr.open('GET', `http://localhost:5000/api/books/${this.props.bookId}/preview`, true);

        xhr.onprogress = (event) => {
            if (event.lengthComputable) {
                const percent = Math.round((event.loaded / event.total) * 100);
                this.setState({ downloadProgress: percent });
            } else {
                this.setState({ downloadProgress: 75 });
            }
        };

        xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
                const data = JSON.parse(xhr.responseText);
                const total = data.totalPages || data.pages?.length || 1;
                this.setState(prev => ({
                    pages: data.pages || [],
                    totalPages: total,
                    currentPage: Math.min(prev.currentPage, total),
                    coverImage: data.coverImage || '',
                    previewLink: data.previewLink || '',
                    downloadProgress: 100,
                    downloading: false
                }));
            } else {
                this.setState({ error: 'Failed to load book preview', downloading: false });
            }
        };

        xhr.onerror = () => {
            this.setState({ error: 'XHR error downloading preview', downloading: false });
        };

        xhr.send();
    };

    handlePageChange = (delta) => {
        this.setState(prev => ({
            currentPage: Math.max(1, Math.min(prev.totalPages, prev.currentPage + delta))
        }));
    };

    render() {
        const {
            currentPage,
            totalPages,
            pages,
            coverImage,
            previewLink,
            downloadProgress,
            downloading,
            saveStatus,
            error
        } = this.state;

        const activePageObj = pages.find(p => p.page === currentPage);
        const percentRead = Math.round((currentPage / totalPages) * 100);
        const resolvedCover = coverImage && !coverImage.startsWith('http')
            ? `http://localhost:5000${coverImage}`
            : coverImage;

        return (
            <div className="ai_widget_box">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                    <h4>ReadingTracker — E-Book Progress ({percentRead}%)</h4>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        <button type="button" className="button_class" onClick={this.handleDownloadPreview} disabled={downloading}>
                            {downloading ? 'Downloading Preview...' : 'Load Preview Excerpt (XHR)'}
                        </button>
                        {previewLink && (
                            <a href={previewLink} target="_blank" rel="noreferrer" className="button_class">
                                Open Official Scans
                            </a>
                        )}
                    </div>
                </div>

                {downloadProgress > 0 && (
                    <div className="progress_bar_wrap">
                        <div className="progress_bar_fill" style={{ width: `${downloadProgress}%` }}>
                            Download: {downloadProgress}%
                        </div>
                    </div>
                )}

                {error && <div className="auth_error" style={{ marginTop: '10px' }}>{error}</div>}

                {pages.length > 0 && (
                    <div className="ai_result_card">
                        {currentPage === 1 && resolvedCover && (
                            <div style={{ marginBottom: '10px' }}>
                                <img
                                    src={resolvedCover}
                                    alt={this.props.bookTitle}
                                    style={{ maxHeight: '140px', borderRadius: '4px', border: '1px solid var(--border-soft)' }}
                                />
                            </div>
                        )}
                        <p style={{ whiteSpace: 'pre-line', color: '#fff', marginBottom: '12px' }}>
                            {activePageObj?.text}
                        </p>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                            <div style={{ display: 'flex', gap: '8px' }}>
                                <button type="button" className="button_class" onClick={() => this.handlePageChange(-1)}>Prev Page</button>
                                <span style={{ alignSelf: 'center' }}>Page {currentPage} / {totalPages}</span>
                                <button type="button" className="button_class" onClick={() => this.handlePageChange(1)}>Next Page</button>
                            </div>
                            {this.props.onQuoteShare && (
                                <button
                                    type="button"
                                    className="button_class"
                                    onClick={() => this.props.onQuoteShare({ title: this.props.bookTitle, quote: activePageObj?.text })}
                                >
                                    Share Excerpt Quote
                                </button>
                            )}
                        </div>
                    </div>
                )}

                {saveStatus && <small style={{ display: 'block', marginTop: '8px', color: '#c9a86a' }}>{saveStatus}</small>}
            </div>
        );
    }
}

ReadingTracker.defaultProps = {
    bookTitle: 'E-Book'
};

export default ReadingTracker;