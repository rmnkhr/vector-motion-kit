import avatar from '../assets/images/roman_avatar.png';

const InfoPage: React.FC = () => {
    return (
        <div className="info-page">
            <header className="info-header">
                <h1>Info</h1>
            </header>

            <div className="info-scroll-area">
                <main className="info-main">
                    <section className="info-section">
                        <h2>About Vector Motion Kit</h2>
                        <p>
                            Vector Motion Kit is a dedicated tool for working with vector motion and animated vector assets.
                            Built with both developers and designers in mind, it provides a streamlined environment to create,
                            preview, edit, and export vector animations. Whether you are implementing subtle micro-interactions,
                            building dynamic UI animations, or crafting rich motion graphics, Vector Motion Kit gives you
                            the necessary control to bring your vector assets to life seamlessly.
                        </p>
                    </section>

                    <section className="info-section beta-banner">
                        <div className="beta-badge">Beta Version</div>
                        <p>
                            <strong>Vector Motion Kit is currently in Beta.</strong>
                        </p>
                        <p>
                            We are excited to share this early access version with you! Please keep in mind that the tool
                            is still actively evolving, so features may change and you might occasionally encounter bugs.
                            Your feedback is incredibly valuable and always welcome to help shape the future of the project.
                        </p>
                    </section>

                    <section className="info-section">
                        <h2>About the Developer</h2>
                        <div className="developer-profile">
                            <div className="avatar-container">
                                <img src={avatar} alt="Roman Khrupa" className="developer-avatar" />
                            </div>
                            <div className="developer-details">
                                <p>
                                    Hi! I’m Roman Khrupa. Vector Motion Kit is an indie project I started with a simple motivation:
                                    making vector animation workflows easier and more intuitive. The goal is to bridge the gap
                                    between design and development, saving time and reducing the friction typically involved in
                                    animating vector assets.
                                </p>
                                <ul className="social-links">
                                    <li><strong>GitHub:</strong> <a href="https://github.com/rmnkhr" target="_blank" rel="https://github.com/rmnkhr">/rmnkhr</a></li>
                                    <li><strong>LinkedIn:</strong> <a href="https://www.linkedin.com/in/roman-khrupa/" target="_blank" rel="https://www.linkedin.com/in/roman-khrupa/">/roman-khrupa</a></li>
                                    <li><strong>Twitter/X:</strong> <a href="https://x.com/romankhrupa" target="_blank" rel="https://x.com/romankhrupa">/romankhrupa</a></li>
                                    <li><strong>Portfolio:</strong> <a href="https://rmnkhrdev.web.app/" target="_blank" rel="https://rmnkhrdev.web.app/">rmnkhrdev.web.app</a></li>
                                </ul>
                            </div>
                        </div>
                    </section>

                    <section className="info-section">
                        <h2>ShapeShifter Format</h2>
                        <p>
                            Vector Motion Kit is designed to fully support ShapeShifter-based assets and workflows.
                        </p>
                        <p>
                            <a href="https://github.com/alexjlockwood/ShapeShifter" target="_blank" rel="noopener noreferrer">ShapeShifter</a> is
                            a powerful open-source project created by Alex Lockwood, built specifically for creating animated vector icons.
                            It is widely used for its robust support of complex path-to-path morph animations and its reliable export
                            to AnimatedVectorDrawable for Android. By integrating with ShapeShifter workflows, Vector Motion Kit
                            ensures compatibility with the standards and techniques you already rely on.
                        </p>
                    </section>

                    <section className="info-section">
                        <h2>Useful Links</h2>
                        <ul className="useful-links">
                            <li>
                                <span className="material-symbols-rounded">menu_book</span>
                                <a href="#" target="_blank" rel="noopener noreferrer">Documentation</a>
                            </li>
                            <li>
                                <span className="material-symbols-rounded">bug_report</span>
                                <a href="#" target="_blank" rel="noopener noreferrer">Report a bug / Request a feature</a>
                            </li>
                            <li>
                                <span className="material-symbols-rounded">map</span>
                                <a href="#" target="_blank" rel="noopener noreferrer">Roadmap</a>
                            </li>
                        </ul>
                    </section>
                </main>
            </div>
        </div>
    );
};

export default InfoPage;
