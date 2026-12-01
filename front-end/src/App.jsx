import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import Home from './Home';
import LogIn from './LogIn'
import SignUp from './SignUp'
import ForgotPW from './ForgotPW'
import TargetGPA from './TargetGPA'
import OverviewGPA from './OverviewGPA'
import CourseEntryForm from './CourseEntryForm'
import DegreeRequirements from './DegreeRequirements';
import Header from "./components/Header";
import DegreeProgress from './DegreeProgress';
import FAQ from "./FAQ";
import DepartmentContact from "./DepartmentContact"
import GraduationCheck from './GraduationCheck';
import Declaration from './Declaration';
import StudentInformation from './StudentInformation'
import CoursesSearch from './CoursesSearch'
import ProtectedRoute from './components/ProtectedRoute'
import PublicOnlyRoute from './components/PublicOnlyRoute'

const App = () => {
  return (
    <Router>
      <Header />
      <Routes>
        {/* only for logged-out users */}
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<LogIn />} />
          <Route path="/signup" element={<SignUp />} />
        </Route>

        {/* anyone can use it */}
        <Route path="/forgot-password" element={<ForgotPW />} />
        {/* only for logged-in users */}
        <Route element={<ProtectedRoute />}>
          <Route path="/" element={<Home />} />
          <Route path="/gpa/overview" element={<OverviewGPA />} />
          <Route path="/gpa/target" element={<TargetGPA />} />
          <Route path="/courses/add" element={<CourseEntryForm />} />
          <Route path="/student-information" element={<StudentInformation />} />
          <Route path="/courses" element={<CoursesSearch />} />
          <Route path="/degree/progress" element={<DegreeProgress />} />
          <Route path="/degree/requirements" element={<DegreeRequirements />} />
          <Route path="/graduation-check" element={<div />} />
          <Route path="/faq" element={<FAQ />} />
          <Route path="/department/contact" element={<DepartmentContact />} />
          <Route path="/degree/graduation" element={<GraduationCheck />} />
          <Route path="/declaration" element={<Declaration />} />
        </Route>
      </Routes>
    </Router>
  )
}

export default App