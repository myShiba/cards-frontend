import ShibaMark from './ShibaMark';

type PageTitleProps = {
  /** Colour behind the mark, so its outline matches the surface it sits on. */
  markOutline?: string;
};

function PageTitle({ markOutline }: PageTitleProps) {
  return (
    <a className="brand" href="/" aria-label="MyShiba home">
      <ShibaMark className="brand-mark" outline={markOutline} />
      <h1 id="title" className="brand-name">
        MyShiba <small>Dog Shelter Manager</small>
      </h1>
    </a>
  );
}

export default PageTitle;
