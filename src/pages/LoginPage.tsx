import PageTitle from '../components/PageTitle';
import Login from '../components/Login';
import ShibaMark from '../components/ShibaMark';

const LoginPage = () => {
  return (
    <div className="auth">
      <header className="auth-art">
        <PageTitle markOutline="#FBF1E1" />
        <div>
          <p className="h1 auth-statement">Adopt from a shelter and gain a new friend.</p>
          <p>Shelters list their dogs with photos. Adopters browse, save favourites and reach out in one place.</p>
        </div>
        <ShibaMark className="auth-face" outline="#FBF1E1" />
      </header>
      <Login />
    </div>
  );
};

export default LoginPage;
