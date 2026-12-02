import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import "./TargetGPA.css";
import api from "../api";

function TargetGPA() {
  const [gpaData, setGpaData] = useState(null);
  const [targetGPA, setTargetGPA] = useState("");
  const [creditLeft, setCreditLeft] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  // Get GPA data and saved target GPA from the backend
  useEffect(() => {
    api.get("/degree-progress/gpa")
      .then(response => {
        const data = response.data;
        setGpaData(data);

        api.get("/target-gpa")
          .then(response => {
            const target = response.data;

            setTargetGPA(String(target.targetGPA));
            setCreditLeft(String(target.futureCredits));

            // Calculate required GPA using saved data
            return api.post("/calculate-target-gpa", {
              currentGPA: Number(data.cumulativeGPA),
              targetGPA: Number(target.targetGPA),
              completedCredits: Number(data.gpaCredits),
              futureCredits: Number(target.futureCredits)
            })
              .then(response => setResult(response.data))
              .catch(() => setError("Could not calculate required GPA."));
          })
          .catch(error => {
            console.error(
              "Target GPA API error:",
              error.response?.status,
              error.response?.data
            );

            if (error.response?.status !== 404) {
              setError(
                error.response?.data?.error ??
                "Could not load saved target GPA data."
              );
            }
          });
      })
      .catch(() => setError("Could not load GPA data."));
  }, []);

  // Calculate required GPA using the backend
  const calculateGPA = () => {
    setResult(null);
    setError("");

    if (!gpaData || targetGPA === "" || creditLeft === "") {
      setError("Please enter a target GPA and remaining credits.");
      return;
    }

    if (typeof gpaData.cumulativeGPA !== "number") {
      setError("Current GPA is not available.");
      return;
    }

    
    api.post("/calculate-target-gpa", {
      currentGPA: Number(gpaData.cumulativeGPA),
      targetGPA: Number(targetGPA),
      completedCredits: Number(gpaData.gpaCredits),
      futureCredits: Number(creditLeft)
    })
      .then(response => {
        setResult(response.data);

        // Save target GPA data to MongoDB
        return api.put("/target-gpa", {
          targetGPA: Number(targetGPA),
          futureCredits: Number(creditLeft)
        })
          .catch(() => setError("Calculation succeeded, but target GPA could not be saved."));
      })
      .catch(error => setError(error.response?.data?.error ?? "Calculation failed."));
  };

  return (
    <div className="target-gpa-page">
      <div className="target-gpa-container">
        <h2>GPA Calculator</h2>

        {/* Current GPA information */}
        <section className="target-gpa-summary">
          <p>Credits Taken: {gpaData?.creditsTaken ?? "—"}</p>
          <p>Credits Left: {gpaData?.creditsLeft ?? "—"}</p>

          <div className="target-gpa-overall">
            <p>Major GPA: {gpaData?.majorGPA ?? "—"}</p>
            <p>Minor GPA: {gpaData?.minorGPA ?? "—"}</p>
            <p>Cumulative GPA: {gpaData?.cumulativeGPA ?? "—"}</p>
          </div>
        </section>

        {/* GPA planning section */}
        <section className="target-gpa-planner">
          <h3>Plan Your GPA</h3>

          <div className="target-gpa-inputs">
            <div className="target-gpa-fields">
              <div className="target-gpa-input-row">
                <label htmlFor="target-gpa">
                  Target GPA:
                </label>
                <input
                  id="target-gpa"
                  type="number"
                  min="0"
                  max="4"
                  step="0.01"
                  placeholder="e.g. 3.90"
                  value={targetGPA}
                  onChange={e => {
                    setTargetGPA(e.target.value);
                    setResult(null);
                  }}
                />
              </div>

              <div className="target-gpa-input-row">
                <label htmlFor="credit-left">
                  Credit Left:
                </label>
                <input
                  id="credit-left"
                  type="number"
                  min="1"
                  step="1"
                  placeholder="e.g. 16"
                  value={creditLeft}
                  onChange={e => {
                    setCreditLeft(e.target.value);
                    setResult(null);
                  }}
                />
              </div>

              <button
                type="button"
                className="target-gpa-home target-gpa-calculate-button"
                onClick={calculateGPA}
                disabled={!gpaData}
              >
                Calculate
              </button>
            </div>

            <div className="target-gpa-divider" />

            <div className="target-gpa-achievable">
              <h4>Achievable?</h4>
              <p>
                {result
                  ? (result.achievable ? "Yes" : "No")
                  : "-"}
              </p>
            </div>
            </div>
            
      

          {error && <p>{error}</p>}
        </section>

        {/* Estimated grades section */}
        <section className="target-gpa-estimate">
          <h3>Required Grades</h3>

          <p className="target-gpa-estimate-description">
            How many A / A- grades do you need to reach
            your target GPA?
          </p>

          <p>Required GPA: {result ? result.requiredGPA : "—"}</p>

          <div className="target-gpa-results">
            <div className="target-gpa-result-item">
              <h4>A needed</h4>
              <p>{result?.numA ?? "-"}</p>
            </div>

            <div className="target-gpa-result-divider" />

            <div className="target-gpa-result-item">
              <h4>A- needed</h4>
              <p>{result?.numAMinus ?? "-"}</p>
              </div>
              </div>
          </section>

        {/* Home button */}
        <Link to="/" className="target-gpa-home">
          Home
        </Link>
      </div>
    </div>
  );
}

export default TargetGPA;
