document.addEventListener('DOMContentLoaded', () => {
  const selectedSymptoms = new Set();

  // DOM references
  const searchInput = document.getElementById('symptom-search');
  const selectedContainer = document.getElementById('selected-symptoms');
  const categoriesContainer = document.getElementById('symptom-categories');
  const btnDiagnose = document.getElementById('btn-diagnose');
  const btnClear = document.getElementById('btn-clear');
  const btnBack = document.getElementById('btn-back');
  const stepSymptoms = document.getElementById('step-symptoms');
  const stepResults = document.getElementById('step-results');
  const resultsContainer = document.getElementById('results-container');
  const loading = document.getElementById('loading');

  // Load symptoms
  fetchSymptoms();

  async function fetchSymptoms() {
    try {
      const res = await fetch('/api/symptoms');
      const data = await res.json();
      renderCategories(data);
    } catch (err) {
      categoriesContainer.innerHTML = '<p style="color: var(--danger); padding: 20px;">Failed to load symptoms. Please refresh the page.</p>';
    }
  }

  function renderCategories(grouped) {
    categoriesContainer.innerHTML = '';

    const categoryOrder = [
      'General', 'Respiratory', 'Digestive', 'Cardiovascular',
      'Eyes', 'Ears', 'Urinary', 'Skin', 'Neurological', 'Mental Health'
    ];

    const sortedKeys = Object.keys(grouped).sort((a, b) => {
      const ai = categoryOrder.indexOf(a);
      const bi = categoryOrder.indexOf(b);
      return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
    });

    for (const category of sortedKeys) {
      const symptoms = grouped[category];
      const categoryEl = document.createElement('div');
      categoryEl.className = 'category open';

      categoryEl.innerHTML = `
        <button class="category-header">
          <span>${category} <span class="count">(${symptoms.length})</span></span>
          <svg class="chevron" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
            <path d="m6 9 6 6 6-6"/>
          </svg>
        </button>
        <div class="category-body">
          <div class="symptom-grid">
            ${symptoms.map(s => `
              <div class="symptom-item" data-id="${s.id}">
                <div class="symptom-checkbox">
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="white" stroke-width="3">
                    <path d="M20 6 9 17l-5-5"/>
                  </svg>
                </div>
                <span>${s.label}</span>
              </div>
            `).join('')}
          </div>
        </div>
      `;

      // Toggle category
      categoryEl.querySelector('.category-header').addEventListener('click', () => {
        categoryEl.classList.toggle('open');
      });

      // Symptom click handlers
      categoryEl.querySelectorAll('.symptom-item').forEach(item => {
        item.addEventListener('click', () => {
          const id = item.dataset.id;
          if (selectedSymptoms.has(id)) {
            selectedSymptoms.delete(id);
            item.classList.remove('selected');
          } else {
            selectedSymptoms.add(id);
            item.classList.add('selected');
          }
          updateUI();
        });
      });

      categoriesContainer.appendChild(categoryEl);
    }
  }

  function updateUI() {
    // Update selected tags
    selectedContainer.innerHTML = '';
    for (const id of selectedSymptoms) {
      const item = document.querySelector(`.symptom-item[data-id="${id}"]`);
      const label = item ? item.querySelector('span').textContent : id;

      const tag = document.createElement('span');
      tag.className = 'selected-tag';
      tag.innerHTML = `${label}<button data-id="${id}">&times;</button>`;
      tag.querySelector('button').addEventListener('click', (e) => {
        e.stopPropagation();
        removeSymptom(id);
      });
      selectedContainer.appendChild(tag);
    }

    // Update buttons
    const hasSelection = selectedSymptoms.size > 0;
    btnDiagnose.disabled = !hasSelection;
    btnClear.disabled = !hasSelection;
  }

  function removeSymptom(id) {
    selectedSymptoms.delete(id);
    const item = document.querySelector(`.symptom-item[data-id="${id}"]`);
    if (item) item.classList.remove('selected');
    updateUI();
  }

  // Search
  searchInput.addEventListener('input', () => {
    const query = searchInput.value.toLowerCase().trim();
    document.querySelectorAll('.symptom-item').forEach(item => {
      const label = item.querySelector('span').textContent.toLowerCase();
      item.classList.toggle('hidden', query && !label.includes(query));
    });

    // Show/hide categories with no visible items
    document.querySelectorAll('.category').forEach(cat => {
      const visible = cat.querySelectorAll('.symptom-item:not(.hidden)').length;
      cat.style.display = visible === 0 ? 'none' : '';
      if (query && visible > 0) cat.classList.add('open');
    });
  });

  // Clear all
  btnClear.addEventListener('click', () => {
    selectedSymptoms.clear();
    document.querySelectorAll('.symptom-item.selected').forEach(el => el.classList.remove('selected'));
    updateUI();
  });

  // Diagnose
  btnDiagnose.addEventListener('click', async () => {
    if (selectedSymptoms.size === 0) return;

    stepSymptoms.classList.remove('active');
    loading.classList.remove('hidden');

    try {
      const res = await fetch('/api/diagnose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ selectedSymptoms: Array.from(selectedSymptoms) })
      });

      const data = await res.json();

      // Small delay for UX
      await new Promise(r => setTimeout(r, 600));

      loading.classList.add('hidden');
      renderResults(data);
      stepResults.classList.add('active');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      loading.classList.add('hidden');
      stepSymptoms.classList.add('active');
      alert('An error occurred. Please try again.');
    }
  });

  // Back button
  btnBack.addEventListener('click', () => {
    stepResults.classList.remove('active');
    stepSymptoms.classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  function renderResults(data) {
    resultsContainer.innerHTML = '';

    if (!data.results || data.results.length === 0) {
      resultsContainer.innerHTML = `
        <div class="no-results">
          <h3>No matching conditions found</h3>
          <p>Try selecting different or additional symptoms for better results.</p>
        </div>
      `;
      return;
    }

    for (const result of data.results) {
      const scoreColor = result.score >= 70 ? 'var(--success)' :
                          result.score >= 40 ? 'var(--warning)' : 'var(--gray-400)';

      const card = document.createElement('div');
      card.className = 'result-card';
      card.innerHTML = `
        <div class="result-card-header">
          <div>
            <h3>${result.disease}</h3>
            <p>${result.description}</p>
            <span class="severity-badge severity-${result.severity}">${result.severity}</span>
          </div>
          <div class="match-badge">
            <span class="match-score" style="color: ${scoreColor}">${result.score}%</span>
            <span class="match-label">Match</span>
          </div>
        </div>
        <div class="result-card-body">
          <div class="result-section">
            <div class="result-section-title">Matched Symptoms (${result.matchedCount}/${result.totalDiseaseSymptoms})</div>
            <div class="matched-symptoms">
              ${result.matchedSymptoms.map(s => `<span class="matched-symptom-tag">${s}</span>`).join('')}
            </div>
          </div>

          <div class="result-section">
            <div class="result-section-title">Suggested Medicines</div>
            <table class="medicine-table">
              <thead>
                <tr>
                  <th>Medicine</th>
                  <th>Dosage</th>
                  <th>Purpose</th>
                </tr>
              </thead>
              <tbody>
                ${result.medicines.map(m => `
                  <tr>
                    <td class="medicine-name">${m.name}</td>
                    <td class="medicine-dosage">${m.dosage}</td>
                    <td class="medicine-purpose">${m.purpose}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>

          <div class="result-section">
            <div class="result-section-title">Medical Advice</div>
            <div class="advice-box">${result.advice}</div>
          </div>
        </div>
      `;

      resultsContainer.appendChild(card);
    }

    // Add disclaimer at the bottom
    if (data.disclaimer) {
      const disc = document.createElement('div');
      disc.className = 'result-disclaimer';
      disc.innerHTML = `<strong>Important:</strong> ${data.disclaimer}`;
      resultsContainer.appendChild(disc);
    }
  }
});
