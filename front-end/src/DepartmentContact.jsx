
import { Link } from 'react-router-dom'
import { useState, useEffect} from 'react'
import './DepartmentContact.css'
import api from '../api'

function DepartmentContact () {
  const [departments, setDepartments] = useState([]);
  const [advisor, setAdvisor] = useState('');
  const [email, setEmail] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [major, setMajor] = useState('');
  const [minor, setMinor] = useState('');


  useEffect(() => {
    api.get('/student-information')
      .then((response) => {
        setMajor(response.data.major || '');
        setMinor(response.data.minor || '');
      })
      .catch((error) => console.log(error))

    api.get('/api/departments')
      .then((response) => setDepartments(response.data))
      .catch((error) => console.log(error))
    
    api.get('/api/advisor') 
      .then((response) => {
        setAdvisor(response.data.advisorName || '');
        setEmail(response.data.advisorEmail || '');
      })
      .catch((error) => console.log(error))
  }, []);

  const toggleForm = () => {
    setShowForm(!showForm);
  };
  const handleSubmit = async(event) => {
    event.preventDefault()
    
    try{
      const response = await api.put('/api/advisor', {
        advisorName:advisor,
        advisorEmail: email,
      })
      setAdvisor(response.data.advisorName)
      setEmail(response.data.advisorEmail)
      setShowForm(false)
    
    } catch (error) {
      console.log(error) 
      alert('Could not save advisor information')
    }
  };
  const handleDelete = async() => {
  if (!window.confirm('Are you deleting this advisor?')) {
    return 
  }
  try {
    await api.delete('/api/advisor')
    setAdvisor('')
    setEmail('')
    setShowForm(false)
  }
  catch(error) {
    console.log(error)
    alert('Could not delete advisor information')
  }
};
  console.log('Departments:', departments)
  console.log('Major:', major)
  console.log('Minor:', minor)



  const studentDepartments = departments.filter((department) => {
    const departmentName = department.department.toLowerCase();
    const studentMajor = major.toLowerCase();
    const studentMinor = minor.toLowerCase();
    if (studentMajor == 'computer and data science'){
      if(departmentName == 'computer science' ||
         departmentName == 'data science'){
         return true;
        
        }
    }
    return departmentName === studentMajor ||
           departmentName === studentMinor;

  });
  return (
    <div className="contact-page">
      <div className="contact-main">

        <h1>Department Contacts</h1>

        <section className="contact-departments">
          <h2>Your Departments</h2>

            {studentDepartments.map((department) => (
              <div className="contact-card" key={department.department}>
                <h3>{department.department}</h3>
              
                <div className="contact-card-buttons">
                {department.phone && department.phone !=='Not available' && (
                  <a href={`tel:${department.phone}`}>
                    Contact
                  </a>
                )}
                  <a href={department.website} target="_blank" rel="noreferrer">
                    Website
                  </a>
                </div>
              </div>
            ))}
            {studentDepartments.length === 0 && <p>No departments found.</p>}
        </section>

        <section className="contact-advisor-section">
          <h2>Advisor Contact</h2>
          <div className="contact-card-buttons">
            <div className="contact-card">
              <h3>{advisor || 'Your Advisor'}</h3>

              {email ? (
                <a href={`mailto:${email}`}>Email</a>
              ) : (
                <a href="https://cas.nyu.edu/advising/advising-staff.html">
                  Find Advisor
                </a>
              )}

              <button type="button" onClick={toggleForm}>
                {advisor ? 'Edit advisor' : 'Add advisor'}
               
              </button>
              {advisor && email && !showForm && (
                <button 
                  type="button"
                  className="contact-delete-button"
                  onClick={handleDelete}
                  >
                    Delete
                  </button>
              )}
            </div>
          </div>  
          

          {showForm && (
            <form className="contact-advisor-form" onSubmit={handleSubmit}>
              <input
                type="text"
                placeholder="Advisor name"
                value={advisor}
                onChange={(event) => setAdvisor(event.target.value)}
                required
              />
              <input
                type="email"
                placeholder="Advisor email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
              <button type="submit">Save</button>
            </form>
          )}
        </section>
        <section className="contact-support-section">
          <h2>Contact Support </h2>
          <div className="contact-card">
            <p>Contact violet path team if you need help</p>
            <button
            type="button"
            className = "contact-support-button"
            onClick={() => alert("Please email us at supportvioletpath@gmail.com")}
            >
              Contact Support
            </button>
          
          </div>
        </section>
        <Link to="/" className="contact-home-button">
         Home
        </Link>
      </div>
    </div>
  );
}

export default DepartmentContact;
