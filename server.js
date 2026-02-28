const express = require('express');
const path = require('path');
const diseases = require('./data/diseases.json');
const symptoms = require('./data/symptoms.json');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Get all available symptoms grouped by category
app.get('/api/symptoms', (req, res) => {
  const grouped = {};
  for (const symptom of symptoms) {
    if (!grouped[symptom.category]) {
      grouped[symptom.category] = [];
    }
    grouped[symptom.category].push(symptom);
  }
  res.json(grouped);
});

// Diagnose based on selected symptoms
app.post('/api/diagnose', (req, res) => {
  const { selectedSymptoms } = req.body;

  if (!selectedSymptoms || !Array.isArray(selectedSymptoms) || selectedSymptoms.length === 0) {
    return res.status(400).json({ error: 'Please select at least one symptom.' });
  }

  const results = [];

  for (const disease of diseases) {
    const matchingSymptoms = disease.symptoms.filter(s => selectedSymptoms.includes(s));
    const matchCount = matchingSymptoms.length;

    if (matchCount === 0) continue;

    const matchPercentage = Math.round((matchCount / disease.symptoms.length) * 100);
    const coveragePercentage = Math.round((matchCount / selectedSymptoms.length) * 100);

    // Combined score: weighted average of how well disease matches symptoms and vice versa
    const score = Math.round(matchPercentage * 0.6 + coveragePercentage * 0.4);

    if (score >= 20) {
      const matchedLabels = matchingSymptoms.map(sid => {
        const found = symptoms.find(s => s.id === sid);
        return found ? found.label : sid;
      });

      results.push({
        disease: disease.name,
        description: disease.description,
        severity: disease.severity,
        matchPercentage,
        coveragePercentage,
        score,
        matchedSymptoms: matchedLabels,
        totalDiseaseSymptoms: disease.symptoms.length,
        matchedCount: matchCount,
        medicines: disease.medicines,
        advice: disease.advice
      });
    }
  }

  results.sort((a, b) => b.score - a.score);

  res.json({
    selectedCount: selectedSymptoms.length,
    results: results.slice(0, 5),
    disclaimer: 'This is for informational purposes only and is NOT a substitute for professional medical advice, diagnosis, or treatment. Always seek the advice of a qualified healthcare provider.'
  });
});

app.listen(PORT, () => {
  console.log(`Symptom Diagnosis App running at http://localhost:${PORT}`);
});
