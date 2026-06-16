import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import Layout from '@/components/Layout';
import Login from '@/pages/Login';
import Addresses from '@/pages/Addresses';
import Trips from '@/pages/Trips';
import Report from '@/pages/Report';
import Profile from '@/pages/Profile';
import Expenses from '@/pages/Expenses';

function Protected({ children }) {
  const { user } = useAuth();
  return user ? children : <Navigate to="/connexion" replace />;
}

export default function App() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route path="/connexion" element={user ? <Navigate to="/trajets" replace /> : <Login />} />
      <Route
        element={
          <Protected>
            <Layout />
          </Protected>
        }
      >
        <Route path="/trajets" element={<Trips />} />
        <Route path="/adresses" element={<Addresses />} />
        <Route path="/rapport" element={<Report />} />
        <Route path="/profil" element={<Profile />} />
        <Route path="/notes-de-frais" element={<Expenses />} />
      </Route>
      <Route path="*" element={<Navigate to={user ? '/trajets' : '/connexion'} replace />} />
    </Routes>
  );
}
