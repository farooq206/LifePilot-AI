// The top bar and title block shared by every page, so they all look the same.
function PageHeader({ section, title, heading, subtitle, action = null }) {
  return (
    <>
      <header className="topbar">
        <div>
          <p className="breadcrumb">Workspace / {section}</p>
          <h2>{title}</h2>
        </div>
      </header>

      <section className="welcome-section">
        <div>
          <h1>{heading}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action}
      </section>
    </>
  );
}

export default PageHeader;
