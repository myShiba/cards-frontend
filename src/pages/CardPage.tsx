import PageTitle from '../components/PageTitle';
import LoggedInName from '../components/LoggedInName';
import CardUI from '../components/CardUI';

// The app shell: a cream frame holding the top bar and the side nav,
// with the work on a white sheet (CardUI renders the nav and the sheet).
const CardPage = () => {
  return (
    <div className="shell">
      <header className="topbar">
        <PageTitle />
        <LoggedInName />
      </header>
      <CardUI />
    </div>
  );
};

export default CardPage;
