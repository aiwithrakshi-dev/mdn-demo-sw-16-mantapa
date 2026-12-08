/*! Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import {lazy,Suspense,useEffect} from 'react';
import {Routes,Route,useLocation} from 'react-router-dom';
import {Toaster} from '@/components/ui/sonner';
import {TooltipProvider} from '@/components/ui/tooltip';
import ErrorBoundary from './components/ErrorBoundary';
import Home from './pages/Home';
import {Loader2} from 'lucide-react';
import './styles/marketing-extra.css';
import './styles/auth.css';
const Login=lazy(()=>import('./pages/Login'));
const PasswordPage=lazy(()=>import('./pages/Login').then(m=>({default:m.PasswordPage})));
const Workspace=lazy(()=>import('./pages/Workspace'));
const Admin=lazy(()=>import('./pages/Admin'));
const FamilyPortal=lazy(()=>import('./pages/Portals').then(m=>({default:m.FamilyPortal})));
const VendorPortal=lazy(()=>import('./pages/Portals').then(m=>({default:m.VendorPortal})));
const VenuePublicPage=lazy(()=>import('./pages/Portals').then(m=>({default:m.VenuePublicPage})));
const Guides=lazy(()=>import('./pages/PublicPages').then(m=>({default:m.Guides})));
const Legal=lazy(()=>import('./pages/PublicPages').then(m=>({default:m.Legal})));
const NotFoundPage=lazy(()=>import('./pages/PublicPages').then(m=>({default:m.NotFoundPage})));
function RouteEffects(){const {pathname}=useLocation();useEffect(()=>{window.scrollTo(0,0);const page=pathname==='/'?'Every date promised once':pathname.split('/').filter(Boolean).at(-1)?.replaceAll('-',' ')||'Mantapa';document.title=`Mantapa — ${page}`},[pathname]);return null}
export default function App(){useEffect(()=>{if(localStorage.getItem('mt-theme')==='dark')document.documentElement.classList.add('dark')},[]);return <ErrorBoundary><TooltipProvider><Toaster/><RouteEffects/><Suspense fallback={<div className="loading-page"><Loader2 size={22} className="spin"/> Opening your register…</div>}><Routes><Route path="/" element={<Home/>}/><Route path="/login" element={<Login/>}/><Route path="/vendor" element={<Login vendor/>}/><Route path="/forgot-password" element={<PasswordPage/>}/><Route path="/reset-password/:token" element={<PasswordPage reset/>}/><Route path="/invite/:token" element={<PasswordPage invite/>}/><Route path="/app/*" element={<Workspace/>}/><Route path="/admin/*" element={<Admin/>}/><Route path="/p/:token" element={<FamilyPortal/>}/><Route path="/vendor/app" element={<VendorPortal/>}/><Route path="/v/:slug" element={<VenuePublicPage/>}/><Route path="/guides" element={<Guides/>}/><Route path="/privacy" element={<Legal/>}/><Route path="/terms" element={<Legal/>}/><Route path="*" element={<NotFoundPage/>}/></Routes></Suspense></TooltipProvider></ErrorBoundary>}
