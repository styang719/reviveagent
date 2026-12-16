import { Navigate, createBrowserRouter, createHashRouter } from 'react-router-dom'
import Home from '@/pages/Home'
import Inbox from '@/pages/Inbox'
import LeadTracking from '@/pages/LeadTracking'
import Marketing from '@/pages/Marketing'
import Opportunities from '@/pages/Opportunities'
import Person from '@/pages/Person'
import Properties from '@/pages/Properties'
import AddHome from '@/pages/AddHome'
import Referrals from '@/pages/Referrals'
import ReferralDetail from '@/pages/ReferralDetail'
import CaseStudies from '@/pages/CaseStudies'
import ReviveAI from '@/pages/ReviveAI'
import Property from '@/pages/Property'
import ReportMap from '@/pages/ReportMap'
import Report from '@/pages/Report'
import ReportComps from '@/pages/ReportComps'
import ReportImprove from '@/pages/ReportImprove'
import { Placeholder } from '@/pages/Placeholder'
import { AppLayout } from './AppLayout'
import { MobileLayout } from '@/mobile/MobileLayout'
import MobileChat from '@/mobile/MobileChat'
import MobileMap from '@/mobile/MobileMap'
import MobileMore from '@/mobile/MobileMore'
import { RouteError } from './RouteError'

// The hosted preview build uses hash routing (no server rewrites there).
const createRouter = import.meta.env.VITE_ROUTER === 'hash' ? createHashRouter : createBrowserRouter

export const router = createRouter([
  {
    // the mobile prototype: same pages, its own shell (Revive AI home, map in the middle of the tab bar)
    path: '/m',
    element: <MobileLayout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <MobileChat /> },
      { path: 'ai', element: <MobileChat /> },
      { path: 'map', element: <MobileMap /> },
      { path: 'more', element: <MobileMore /> },
      { path: 'opportunities', element: <Opportunities /> },
      { path: 'properties', element: <Properties /> },
      { path: 'properties/new', element: <AddHome /> },
      { path: 'projects', element: <Navigate to="/m/properties" replace /> },
      { path: 'leads', element: <LeadTracking /> },
      { path: 'leads/referrals', element: <Referrals /> },
      { path: 'leads/referrals/:id', element: <ReferralDetail /> },
      { path: 'case-studies', element: <CaseStudies /> },
      { path: 'marketing', element: <Marketing /> },
      { path: 'inbox', element: <Inbox /> },
      { path: 'property/:id', element: <Property /> },
      { path: 'person/:id', element: <Person /> },
      { path: '*', element: <Navigate to="/m" replace /> },
    ],
  },
  // the "Add a home" intake on its own, outside the dashboard; it ends on the home's page in the dashboard
  { path: '/intake', element: <AddHome standalone />, errorElement: <RouteError /> },
  // the Report v6 Map & photos section on its own (live map, satellite, county lot lines, comps, gallery)
  { path: '/report-map', element: <ReportMap />, errorElement: <RouteError /> },
  { path: '/report', element: <Report />, errorElement: <RouteError /> },
  // version B: one opportunities section with flip cards, each opening its own deeper page
  { path: '/report-b', element: <Report key="b" variant="b" />, errorElement: <RouteError /> },
  { path: '/report-b/renovation', element: <Report key="b-renovation" variant="b" detail="renovation" />, errorElement: <RouteError /> },
  { path: '/report-b/land', element: <Report key="b-land" variant="b" detail="land" />, errorElement: <RouteError /> },
  { path: '/report/comps', element: <ReportComps />, errorElement: <RouteError /> },
  // the improvement plan for one room, opened from a "Condition by area" card
  { path: '/report/improve/:room', element: <ReportImprove />, errorElement: <RouteError /> },
  { path: '/report/improve', element: <Navigate to="/report/improve/kitchen" replace /> },
  {
    element: <AppLayout />,
    errorElement: <RouteError />,
    children: [
      { path: '/ai', element: <ReviveAI /> },
      { path: '/', element: <Home /> },
      { path: '/opportunities', element: <Opportunities /> },
      { path: '/properties', element: <Properties /> },
      { path: '/properties/new', element: <AddHome /> },
      { path: '/leads', element: <LeadTracking /> },
      { path: '/leads/referrals', element: <Referrals /> },
      { path: '/leads/referrals/:id', element: <ReferralDetail /> },
      { path: '/projects', element: <Navigate to="/properties" replace /> },
      { path: '/case-studies', element: <CaseStudies /> },
      { path: '/marketing', element: <Marketing /> },
      { path: '/inbox', element: <Inbox /> },
      { path: '/property/:id', element: <Property /> },
      { path: '/person/:id', element: <Person /> },
      { path: '*', element: <Placeholder title="Page not found" intro="That link doesn’t go anywhere yet." phase={1} /> },
    ],
  },
])
