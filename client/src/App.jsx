import AIAssistant from './pages/AIAssistant';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import Layout from './components/Layout';
import { RequireRole } from './auth/RequireRole';
import { useAuth } from './auth/AuthContext';
import Login from './pages/Login';
import ChangePassword from './pages/ChangePassword';
import AdminDashboard from './pages/admin/Dashboard';
import Warehouses from './pages/admin/Warehouses';
import WarehouseDetail from './pages/admin/WarehouseDetail';
import Employees from './pages/admin/Employees';
import Catalogue from './pages/admin/Catalogue';
import AdminRequests from './pages/admin/Requests';
import { SupervisorDashboard,SupervisorStock,WorkersActivity,OtherWarehouses,MyRequests,IncomingRequests,WorkerRequests,Suppliers,PurchaseOrders } from './pages/supervisor/Screens';
import WorkerRecord from './pages/worker/Record';

function FirstPage(){
 return <Navigate to="/login" replace/>;
}

function PasswordChangePage() {
 const { user } = useAuth();
 const navigate = useNavigate();
 if (!user) return <Navigate to="/login" replace/>;
 const returnToWorkspace = () => navigate(`/${user.role}`, { replace: true });
 return <div className="password-page-shell"><ChangePassword onDismiss={returnToWorkspace} onComplete={returnToWorkspace}/></div>;
}

export default function App(){
 return <Routes>
  <Route path="/" element={<FirstPage/>}/>
  <Route path="/register" element={<Navigate to="/login?mode=signup" replace/>}/>
  <Route path="/login" element={<Login/>}/>
  <Route path="/change-password" element={<PasswordChangePage/>}/>
  <Route element={<Layout/>}>
   <Route path="/ai-assistant" element={<RequireRole roles={['admin','supervisor','worker']}><AIAssistant/></RequireRole>}/>
   <Route path="/admin" element={<RequireRole roles={['admin']}><AdminDashboard/></RequireRole>}/>
   <Route path="/admin/warehouses" element={<RequireRole roles={['admin']}><Warehouses/></RequireRole>}/>
   <Route path="/admin/warehouses/:id" element={<RequireRole roles={['admin']}><WarehouseDetail/></RequireRole>}/>
   <Route path="/admin/employees" element={<RequireRole roles={['admin']}><Employees/></RequireRole>}/>
   <Route path="/admin/catalogue" element={<RequireRole roles={['admin']}><Catalogue/></RequireRole>}/>
   <Route path="/admin/requests" element={<RequireRole roles={['admin']}><AdminRequests/></RequireRole>}/>
   <Route path="/supervisor" element={<RequireRole roles={['supervisor']}><SupervisorDashboard/></RequireRole>}/>
   <Route path="/supervisor/stock" element={<RequireRole roles={['supervisor']}><SupervisorStock/></RequireRole>}/>
   <Route path="/supervisor/workers-activity" element={<RequireRole roles={['supervisor']}><WorkersActivity/></RequireRole>}/>
   <Route path="/supervisor/other-warehouses" element={<RequireRole roles={['supervisor']}><OtherWarehouses/></RequireRole>}/>
   <Route path="/supervisor/my-requests" element={<RequireRole roles={['supervisor']}><MyRequests/></RequireRole>}/>
   <Route path="/supervisor/incoming-requests" element={<RequireRole roles={['supervisor']}><IncomingRequests/></RequireRole>}/>
   <Route path="/supervisor/worker-requests" element={<RequireRole roles={['supervisor']}><WorkerRequests/></RequireRole>}/>
   <Route path="/supervisor/suppliers" element={<RequireRole roles={['supervisor']}><Suppliers/></RequireRole>}/>
   <Route path="/supervisor/purchase-orders" element={<RequireRole roles={['supervisor']}><PurchaseOrders/></RequireRole>}/>
   <Route path="/worker" element={<RequireRole roles={['worker']}><WorkerRecord/></RequireRole>}/>
  </Route>
  <Route path="*" element={<Navigate to="/" replace/>}/>
 </Routes>;
}
