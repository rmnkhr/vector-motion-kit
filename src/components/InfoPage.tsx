import React from 'react';
import romanAvatar from '../assets/images/roman_avatar.png';
import danyilAvatar from '../assets/images/danyil_avatar.jpg';
import appLogo from '../assets/images/app_logo.svg';

const GitHubIcon = ({ className }: { className?: string }) => (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} width="16" height="16">
        <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
    </svg>
);

const LinkedInIcon = ({ className }: { className?: string }) => (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} width="16" height="16">
        <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
    </svg>
);

const XIcon = ({ className }: { className?: string }) => (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} width="16" height="16">
        <path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932 6.064-6.932zm-1.292 19.494h2.039L6.486 3.24H4.298l13.311 17.407z" />
    </svg>
);

const ArrowIcon = ({ className }: { className?: string }) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} width="16" height="16">
        <path d="M7 17L17 7" />
        <path d="M9 7h8v8" />
    </svg>
);

const InfoPage: React.FC = () => {
    return (
        <div className="info-page">
            <div className="info-scroll-area">
                {/* Brand Hero */}
                <section className="info-hero tool-hero">
                    <div className="hero-logo-wrap">
                        <img src={appLogo} alt="Vector Motion Kit Logo" className="hero-app-logo" />
                        <div className="hero-logo-glow" />
                    </div>
                    <div className="hero-content">
                        <div className="hero-badge">Alpha Access</div>
                        <h1>Vector Motion Kit</h1>
                        <p className="hero-bio">
                            A developer-friendly toolkit for animated vector assets - browse a growing icon library, 
                            preview animations, export ready-to-use files, and convert AVD icons into an editable 
                            format for customization
                        </p>
                    </div>
                </section>

                <main className="info-main-grid">
                    {/* Team Card */}
                    <div className="info-card team-card">
                        <div className="card-header">
                            <span className="material-symbols-rounded card-icon">groups</span>
                            <h2>Development Team</h2>
                        </div>
                        <div className="team-list">
                            <div className="member-profile">
                                <img src={romanAvatar} alt="Roman" className="member-avatar" />
                                <div className="member-info">
                                    <div className="member-meta">
                                        <span className="member-name">Roman Khrupa</span>
                                        <span className="member-role">Creator & Dev</span>
                                    </div>
                                    <div className="member-links">
                                        <a href="https://github.com/rmnkhr" target="_blank" rel="noreferrer" className="member-link-chip">
                                            <GitHubIcon />
                                            <span>GitHub</span>
                                            <ArrowIcon className="member-link-arrow" />
                                        </a>
                                        <a href="https://linkedin.com/in/romankhrupa" target="_blank" rel="noreferrer" className="member-link-chip">
                                            <LinkedInIcon />
                                            <span>LinkedIn</span>
                                            <ArrowIcon className="member-link-arrow" />
                                        </a>
                                        <a href="https://x.com/romankhrupa" target="_blank" rel="noreferrer" className="member-link-chip">
                                            <XIcon />
                                            <span>X</span>
                                            <ArrowIcon className="member-link-arrow" />
                                        </a>
                                    </div>
                                </div>
                            </div>
                            <div className="member-profile">
                                <img src={danyilAvatar} alt="Danyil" className="member-avatar" />
                                <div className="member-info">
                                    <div className="member-meta">
                                        <span className="member-name">Danyil Kobzar</span>
                                        <span className="member-role">Software Engineer</span>
                                    </div>
                                    <div className="member-links">
                                        <a href="https://github.com/polodarb" target="_blank" rel="noreferrer" className="member-link-chip">
                                            <GitHubIcon />
                                            <span>GitHub</span>
                                            <ArrowIcon className="member-link-arrow" />
                                        </a>
                                        <a href="https://www.linkedin.com/in/polodarb/" target="_blank" rel="noreferrer" className="member-link-chip">
                                            <LinkedInIcon />
                                            <span>LinkedIn</span>
                                            <ArrowIcon className="member-link-arrow" />
                                        </a>
                                        <a href="https://x.com/polodarb" target="_blank" rel="noreferrer" className="member-link-chip">
                                            <XIcon />
                                            <span>X</span>
                                            <ArrowIcon className="member-link-arrow" />
                                        </a>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* ShapeShifter Card */}
                    <div className="info-card shapeshifter-card">
                        <div className="card-header">
                            <span className="material-symbols-rounded card-icon">shape_line</span>
                            <h2>ShapeShifter Format</h2>
                        </div>
                        <p>
                            Designed to fully support ShapeShifter-based assets and workflows.
                            The powerful open-source project by Alex Lockwood for creating animated vector icons.
                        </p>
                        <ul className="card-link-list">
                            <li>
                                <a href="https://github.com/alexjlockwood/ShapeShifter" target="_blank" rel="noopener noreferrer">
                                    <span className="material-symbols-rounded">arrow_outward</span>
                                    Visit Repository
                                </a>
                            </li>
                        </ul>
                    </div>

                    {/* Quick Support Card */}
                    <div className="info-card">
                        <div className="card-header">
                            <span className="material-symbols-rounded card-icon">help_center</span>
                            <h2>Support & Feedback</h2>
                        </div>
                        <ul className="card-link-list">
                            <li>
                                <a href="#">
                                    <span className="material-symbols-rounded">menu_book</span>
                                    Documentation
                                </a>
                            </li>
                            <li>
                                <a href="#">
                                    <span className="material-symbols-rounded">bug_report</span>
                                    Report a Bug
                                </a>
                            </li>
                            <li>
                                <a href="#">
                                    <span className="material-symbols-rounded">map</span>
                                    Roadmap
                                </a>
                            </li>
                        </ul>
                    </div>
                </main>
            </div>
        </div>
    );
};

export default InfoPage;
