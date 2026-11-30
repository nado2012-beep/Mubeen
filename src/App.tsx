import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { AppLayout, RequireAuth } from "./components/Layout";
import { Spinner } from "./components/ui";
import Landing from "./pages/Landing";

const Auth = lazy(() => import("./pages/Auth"));
const Onboarding = lazy(() => import("./pages/Onboarding"));
const Diagnostic = lazy(() => import("./pages/Diagnostic"));
const Report = lazy(() => import("./pages/Report"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Tracks = lazy(() => import("./pages/Tracks"));
const TrackDetail = lazy(() => import("./pages/TrackDetail"));
const UnitPlayer = lazy(() => import("./pages/UnitPlayer"));
const Assistant = lazy(() => import("./pages/Assistant"));
const Lab = lazy(() => import("./pages/Lab"));
const SimRun = lazy(() => import("./pages/SimRun"));
const Rawafid = lazy(() => import("./pages/Rawafid"));
const Community = lazy(() => import("./pages/Community"));
const IndexPage = lazy(() => import("./pages/IndexPage"));
const Portfolio = lazy(() => import("./pages/Portfolio"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Methodology = lazy(() => import("./pages/Methodology"));
const Admin = lazy(() => import("./pages/admin/Admin"));
const NotFound = lazy(() => import("./pages/NotFound"));

export default function App() {
  return (
    <Suspense fallback={<Spinner />}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<Landing />} />
          <Route path="login" element={<Auth mode="login" />} />
          <Route path="register" element={<Auth mode="register" />} />
          <Route path="tracks" element={<Tracks />} />
          <Route path="tracks/:id" element={<TrackDetail />} />
          <Route path="lab" element={<Lab />} />
          <Route path="rawafid" element={<Rawafid />} />
          <Route path="community" element={<Community />} />
          <Route path="privacy" element={<Privacy />} />
          <Route path="methodology" element={<Methodology />} />
          <Route path="onboarding" element={<RequireAuth allowUnboarded><Onboarding /></RequireAuth>} />
          <Route path="diagnostic" element={<RequireAuth><Diagnostic /></RequireAuth>} />
          <Route path="diagnostic/:id/report" element={<RequireAuth><Report /></RequireAuth>} />
          <Route path="dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
          <Route path="units/:id" element={<RequireAuth><UnitPlayer /></RequireAuth>} />
          <Route path="assistant" element={<RequireAuth><Assistant /></RequireAuth>} />
          <Route path="lab/attempt/:aid" element={<RequireAuth><SimRun /></RequireAuth>} />
          <Route path="index" element={<RequireAuth><IndexPage /></RequireAuth>} />
          <Route path="portfolio" element={<RequireAuth><Portfolio /></RequireAuth>} />
          <Route path="admin/*" element={<RequireAuth allowUnboarded><Admin /></RequireAuth>} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
