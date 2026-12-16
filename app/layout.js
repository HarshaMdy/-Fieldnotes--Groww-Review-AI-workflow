import Link from 'next/link';
import './styles.css';

export const metadata = {
  title: 'Fieldnotes | Review workspace',
  description: 'Turn product reviews into a weekly product pulse and customer clarification.',
};

export default function RootLayout({ children }) {
  return <html lang="en"><body>
    <header className="site-header">
      <div className="wrap header-inner">
        <Link className="brand" href="/" aria-label="Fieldnotes home"><span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>Fieldnotes</Link>
        <span className="header-label">NEXTLEAP / MILESTONE 05</span>
      </div>
    </header>
    {children}
  </body></html>;
}
