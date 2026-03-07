import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import Landing from './pages/Landing.jsx';
import Login from './pages/Login.jsx';
import Signup from './pages/Signup.jsx';
import Dashboard from './pages/Dashboard.jsx';
import CustomerOrderPage from './pages/CustomerOrderPage.jsx';
import { OrderProvider } from './context/OrderContext.jsx';

// Redirects logged-in users based on role
const RoleRedirect = () => {
    const { user } = useAuth();
    if (user?.role === 'customer') return <Navigate to="/order" />;
    return <Navigate to="/dashboard" />;
};

// Protected route — requires login, redirects by role if wrong area
const AdminRoute = ({ children }) => {
    const { user, loading } = useAuth();
    if (loading) {
        return (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
                <div className="skeleton" style={{ width: 200, height: 40 }} />
            </div>
        );
    }
    if (!user) return <Navigate to="/login" />;
    if (user.role === 'customer') return <Navigate to="/order" />;
    return children;
};

const CustomerRoute = ({ children }) => {
    const { user, loading } = useAuth();
    if (loading) {
        return (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
                <div className="skeleton" style={{ width: 200, height: 40 }} />
            </div>
        );
    }
    if (!user) return <Navigate to="/login" />;
    if (user.role !== 'customer') return <Navigate to="/dashboard" />;
    return children;
};

const GuestRoute = ({ children }) => {
    const { user, loading } = useAuth();
    if (loading) return null;
    if (user) {
        if (user.role === 'customer') return <Navigate to="/order" />;
        return <Navigate to="/dashboard" />;
    }
    return children;
};

function App() {
    return (
        <Router>
            <AuthProvider>
                <OrderProvider>
                    <Routes>
                        <Route path="/" element={<Landing />} />
                        <Route path="/login" element={<GuestRoute><Login /></GuestRoute>} />
                        <Route path="/signup" element={<GuestRoute><Signup /></GuestRoute>} />
                        <Route path="/dashboard" element={<AdminRoute><Dashboard /></AdminRoute>} />
                        <Route path="/admin/pending" element={<AdminRoute><Dashboard initialTab="live-orders" /></AdminRoute>} />
                        <Route path="/order" element={<CustomerRoute><CustomerOrderPage /></CustomerRoute>} />
                        <Route path="*" element={<Navigate to="/" />} />
                    </Routes>
                </OrderProvider>
            </AuthProvider>
        </Router>
    );
}

export default App;
