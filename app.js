import { JOBS, COMPANIES, DSA_SHEET, PREP_TOPICS } from './data.js';
import { isValidPhoneNumber, isValidEmail, isValidLength, isValidUrl } from './validation.js';

// Global State
const STATE = {
  currentView: 'jobs',
  selectedJobId: JOBS[0]?.id || '',
  selectedCompanyId: null, // If set, displays the company's detail guide
  currentPrepTopic: 'aptitude', // aptitude, dsa, technical, hr
  currentPrepTab: 'notes', // notes, quiz
  activeQuizQuestion: {}, // maps topic to current question index
  quizScores: {}, // maps topic to score
  quizUserAnswers: {}, // maps questionId to selectedOptionIndex
  appliedJobs: [], // array of jobIds
  dsaCheckedProblems: {}, // maps problemId to boolean
  dsaNotes: {}, // maps problemId to custom string note
  user: null, // User details for mock Google login (avatar, name, email)
  theme: 'dark', // dark, light
};

// Initial State load from localStorage
function loadState() {
  const saved = localStorage.getItem('prepjob_state');
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      Object.assign(STATE, parsed);
      // Apply correct theme on reload
      if (STATE.theme === 'light') {
        document.body.classList.add('light-theme');
      } else {
        document.body.classList.remove('light-theme');
      }
    } catch (e) {
      console.error("Failed to parse state", e);
    }
  }
}

// Save state to localStorage
function saveState() {
  localStorage.setItem('prepjob_state', JSON.stringify(STATE));
}

// Apply theme helper
function applyTheme() {
  const toggleBtn = document.getElementById('theme-toggle');
  if (!toggleBtn) return;
  
  if (STATE.theme === 'light') {
    document.body.classList.add('light-theme');
    toggleBtn.innerHTML = `<i data-lucide="moon" style="width: 16px; height: 16px;"></i>`;
  } else {
    document.body.classList.remove('light-theme');
    toggleBtn.innerHTML = `<i data-lucide="sun" style="width: 16px; height: 16px;"></i>`;
  }
  
  if (window.lucide) {
    window.lucide.createIcons();
  }
}

// Router & View Swapper
function navigateTo(viewName) {
  STATE.currentView = viewName;
  STATE.selectedCompanyId = null; // Reset company view when navigating away/back
  
  // Update nav menu active states
  document.querySelectorAll('.nav-item').forEach(item => {
    if (item.getAttribute('data-view') === viewName) {
      item.classList.add('active');
    } else {
      item.classList.remove('active');
    }
  });

  renderActiveView();
  saveState();
}

// Render Engine
function renderActiveView() {
  const container = document.getElementById('main-view');
  container.className = 'main-content fade-in';
  
  // Always trigger Lucide icons upgrade after render
  setTimeout(() => {
    if (window.lucide) {
      window.lucide.createIcons();
    }
  }, 50);

  switch (STATE.currentView) {
    case 'jobs':
      renderJobsView(container);
      break;
    case 'companies':
      if (STATE.selectedCompanyId) {
        renderCompanyDetailView(container, STATE.selectedCompanyId);
      } else {
        renderCompaniesGridView(container);
      }
      break;
    case 'prep':
      renderPrepView(container);
      break;
    case 'dsa':
      renderDSAView(container);
      break;
    default:
      container.innerHTML = `<div>View not found</div>`;
  }
}

/* ==========================================================================
   1. JOB BOARD VIEW
   ========================================================================== */
let jobFilterType = 'All';
let jobFilterLocation = 'All';
let jobSearchQuery = '';

function renderJobsView(container) {
  const filteredJobs = JOBS.filter(job => {
    const matchesSearch = job.title.toLowerCase().includes(jobSearchQuery.toLowerCase()) || 
                          job.company.toLowerCase().includes(jobSearchQuery.toLowerCase()) ||
                          job.skills.some(s => s.toLowerCase().includes(jobSearchQuery.toLowerCase()));
    const matchesType = jobFilterType === 'All' || job.type === jobFilterType;
    const matchesLoc = jobFilterLocation === 'All' || job.location.includes(jobFilterLocation);
    return matchesSearch && matchesType && matchesLoc;
  });

  // Ensure selected job is still valid under filters, otherwise select first available
  if (filteredJobs.length > 0 && !filteredJobs.find(j => j.id === STATE.selectedJobId)) {
    STATE.selectedJobId = filteredJobs[0].id;
  }

  const selectedJob = JOBS.find(j => j.id === STATE.selectedJobId);

  container.innerHTML = `
    <h1 class="page-title">Career Opportunities</h1>
    <p class="page-subtitle">Find jobs matching your tech stack, practice core topics, and apply directly.</p>
    
    <!-- Search & Filter Controls -->
    <div class="search-filter-bar">
      <div class="search-input-wrapper">
        <i data-lucide="search"></i>
        <input type="text" id="job-search" class="form-input search-input" placeholder="Search by title, company, skills..." value="${jobSearchQuery}">
      </div>
      <select id="filter-type" class="filter-select">
        <option value="All" ${jobFilterType === 'All' ? 'selected' : ''}>All Types</option>
        <option value="Full-Time" ${jobFilterType === 'Full-Time' ? 'selected' : ''}>Full-Time</option>
        <option value="Internship" ${jobFilterType === 'Internship' ? 'selected' : ''}>Internship</option>
      </select>
      <select id="filter-location" class="filter-select">
        <option value="All" ${jobFilterLocation === 'All' ? 'selected' : ''}>All Locations</option>
        <option value="Bangalore" ${jobFilterLocation === 'Bangalore' ? 'selected' : ''}>Bangalore</option>
        <option value="Hyderabad" ${jobFilterLocation === 'Hyderabad' ? 'selected' : ''}>Hyderabad</option>
        <option value="Pune" ${jobFilterLocation === 'Pune' ? 'selected' : ''}>Pune</option>
        <option value="Remote" ${jobFilterLocation === 'Remote' ? 'selected' : ''}>Remote</option>
        <option value="Hybrid" ${jobFilterLocation === 'Hybrid' ? 'selected' : ''}>Hybrid</option>
      </select>
    </div>

    <div class="jobs-layout">
      <!-- Left side list -->
      <div class="jobs-list">
        ${filteredJobs.length === 0 ? `
          <div class="glass-card" style="text-align: center; padding: 3rem 1.5rem;">
            <i data-lucide="info" style="width: 48px; height: 48px; color: var(--text-muted); margin-bottom: 1rem;"></i>
            <h3>No jobs found matching filters</h3>
            <p style="color: var(--text-muted); font-size: 0.9rem; margin-top: 0.5rem;">Try widening your search terms or selecting 'All' filters.</p>
          </div>
        ` : filteredJobs.map(job => {
          const isApplied = STATE.appliedJobs.includes(job.id);
          const isSelected = job.id === STATE.selectedJobId;
          return `
            <div class="glass-card job-card ${isSelected ? 'selected' : ''}" data-id="${job.id}">
              <div class="job-card-header">
                <div class="company-meta">
                  <div class="company-logo" style="background-color: ${job.logoColor};">${job.logoText}</div>
                  <div class="job-title-company">
                    <h3>${job.title}</h3>
                    <p>${job.company}</p>
                  </div>
                </div>
                ${isApplied ? `<span class="badge badge-success">Applied</span>` : `<span class="badge badge-secondary">New</span>`}
              </div>
              <div class="job-meta-pills">
                <span class="job-meta-pill"><i data-lucide="map-pin" style="width: 12px;"></i>${job.location}</span>
                <span class="job-meta-pill"><i data-lucide="clock" style="width: 12px;"></i>${job.type}</span>
                <span class="job-meta-pill"><i data-lucide="dollar-sign" style="width: 12px;"></i>${job.salary.split(' - ')[0]}</span>
              </div>
              <div class="job-card-footer">
                <span>Exp: ${job.experience}</span>
                <span>Posted: ${job.posted}</span>
              </div>
            </div>
          `;
        }).join('')}
      </div>

      <!-- Right side details -->
      <div class="job-detail-panel">
        ${selectedJob ? `
          <div class="glass-card">
            <div class="job-detail-header">
              <div class="company-meta" style="margin-bottom: 1.5rem;">
                <div class="company-logo" style="background-color: ${selectedJob.logoColor}; width: 56px; height: 56px; font-size: 1.5rem;">${selectedJob.logoText}</div>
                <div class="job-title-company">
                  <h2 style="font-size: 1.5rem; font-weight: 700;">${selectedJob.title}</h2>
                  <p style="font-size: 1.05rem;">${selectedJob.company} &middot; ${selectedJob.location}</p>
                </div>
              </div>
              <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem;">
                <div>
                  <p style="font-size: 0.9rem; color: var(--text-secondary);">Salary Package</p>
                  <p style="font-weight: 700; color: var(--accent-secondary); font-size: 1.15rem;">${selectedJob.salary}</p>
                </div>
                <div>
                  ${STATE.appliedJobs.includes(selectedJob.id) 
                    ? `<button class="btn btn-secondary" style="cursor: not-allowed;" disabled><i data-lucide="check"></i> Application Submitted</button>`
                    : `<button class="btn btn-primary" id="btn-apply-job"><i data-lucide="send"></i> Apply Now</button>`
                  }
                </div>
              </div>
            </div>

            <div class="job-detail-desc">
              <p style="color: var(--text-secondary); margin-bottom: 1rem;">${selectedJob.description}</p>
            </div>

            <div class="job-detail-requirements">
              <h4>Requirements:</h4>
              <ul>
                ${selectedJob.requirements.map(req => `<li>${req}</li>`).join('')}
              </ul>
            </div>

            <div>
              <h4 style="font-size: 1.05rem; font-weight: 600; margin-bottom: 0.75rem;">Desired Skills:</h4>
              <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
                ${selectedJob.skills.map(skill => `<span class="badge badge-secondary" style="border: 1px solid var(--glass-border);">${skill}</span>`).join('')}
              </div>
            </div>
          </div>
        ` : `
          <div class="glass-card" style="text-align: center; padding: 4rem 2rem;">
            <i data-lucide="briefcase" style="width: 64px; height: 64px; color: var(--text-muted); margin-bottom: 1.5rem;"></i>
            <h3>Select a job to view details</h3>
            <p style="color: var(--text-secondary); margin-top: 0.5rem;">Click on any job card from the listings on the left to see description, requirements, salary information, and apply details.</p>
          </div>
        `}
      </div>
    </div>
  `;

  // Attach Listeners
  document.getElementById('job-search').addEventListener('input', (e) => {
    jobSearchQuery = e.target.value;
    renderJobsView(container);
  });
  document.getElementById('filter-type').addEventListener('change', (e) => {
    jobFilterType = e.target.value;
    renderJobsView(container);
  });
  document.getElementById('filter-location').addEventListener('change', (e) => {
    jobFilterLocation = e.target.value;
    renderJobsView(container);
  });

  container.querySelectorAll('.job-card').forEach(card => {
    card.addEventListener('click', () => {
      STATE.selectedJobId = card.getAttribute('data-id');
      renderJobsView(container);
      saveState();
    });
  });

  const applyBtn = document.getElementById('btn-apply-job');
  if (applyBtn) {
    applyBtn.addEventListener('click', () => {
      openApplyModal(selectedJob);
    });
  }
}

/* ==========================================================================
   2. COMPANY PREP GUIDES VIEW
   ========================================================================== */
function renderCompaniesGridView(container) {
  container.innerHTML = `
    <h1 class="page-title">Company Preparation Guides</h1>
    <p class="page-subtitle">Learn about the recruitment pipelines, eligibility criteria, exam patterns, and syllabi of top technology employers.</p>
    
    <div class="company-grid">
      ${COMPANIES.map(company => {
        return `
          <div class="glass-card company-card" data-id="${company.id}">
            <div class="company-logo" style="background-color: ${company.logoColor};">${company.logoText}</div>
            <h3>${company.name}</h3>
            <div class="package-badge">${company.package}</div>
            <p>${company.eligibility.substring(0, 110)}...</p>
            <button class="btn btn-outline" style="width: 100%; margin-top: auto;">Explore Hiring Guide</button>
          </div>
        `;
      }).join('')}
    </div>
  `;

  container.querySelectorAll('.company-card').forEach(card => {
    card.addEventListener('click', () => {
      STATE.selectedCompanyId = card.getAttribute('data-id');
      renderActiveView();
      saveState();
    });
  });
}

function renderCompanyDetailView(container, companyId) {
  const company = COMPANIES.find(c => c.id === companyId);
  if (!company) {
    renderCompaniesGridView(container);
    return;
  }

  container.innerHTML = `
    <button class="btn btn-secondary" id="btn-back-companies" style="margin-bottom: 2rem;">
      <i data-lucide="arrow-left"></i> Back to Companies
    </button>

    <div class="company-guide-view">
      <div class="company-header-hero glass-card">
        <div class="company-logo" style="background-color: ${company.logoColor};">${company.logoText}</div>
        <div class="company-hero-details">
          <h2>${company.name} Hiring Process</h2>
          <p>Package Range: <strong style="color: var(--accent-secondary);">${company.package}</strong> &middot; Focus: Algorithmic & Core Competence</p>
        </div>
      </div>

      <div class="company-guide-grid">
        <!-- Recruitment Timeline Rounds -->
        <div class="glass-card">
          <h3 style="font-size: 1.3rem; font-weight: 700; margin-bottom: 2rem; border-bottom: 1px solid var(--glass-border); padding-bottom: 0.75rem;">Interview & Online Assessment Rounds</h3>
          
          <div class="hiring-timeline">
            ${company.rounds.map((round, index) => `
              <div class="timeline-round">
                <div class="timeline-round-card">
                  <div class="timeline-round-header">
                    <h4>Round ${index + 1}: ${round.name}</h4>
                    <span>${round.duration}</span>
                  </div>
                  <p>${round.description}</p>
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Meta section (Eligibility, syllabus, etc.) -->
        <div class="company-meta-sections">
          <div class="glass-card">
            <h3 style="font-size: 1.15rem; font-weight: 700; margin-bottom: 1rem; color: var(--accent-secondary);">Eligibility Criteria</h3>
            <p style="font-size: 0.95rem; color: var(--text-secondary); line-height: 1.6;">${company.eligibility}</p>
          </div>

          <div class="glass-card">
            <h3 style="font-size: 1.15rem; font-weight: 700; margin-bottom: 1rem; color: var(--accent-secondary);">Exam Pattern & Style</h3>
            <p style="font-size: 0.95rem; color: var(--text-secondary); line-height: 1.6; margin-bottom: 1rem;">${company.pattern}</p>
          </div>

          <div class="glass-card">
            <h3 style="font-size: 1.15rem; font-weight: 700; margin-bottom: 1rem; color: var(--accent-secondary);">Syllabus Topics</h3>
            <ul style="padding-left: 1.25rem; display: flex; flex-direction: column; gap: 0.5rem; font-size: 0.9rem; color: var(--text-secondary);">
              ${company.syllabus.map(topic => `<li>${topic}</li>`).join('')}
            </ul>
          </div>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-back-companies').addEventListener('click', () => {
    STATE.selectedCompanyId = null;
    renderActiveView();
    saveState();
  });
}

/* ==========================================================================
   3. PREPARATION DASHBOARD (Aptitude, DSA, Technical, HR)
   ========================================================================== */
function renderPrepView(container) {
  const currentTopicData = PREP_TOPICS[STATE.currentPrepTopic];
  
  container.innerHTML = `
    <h1 class="page-title">Career Preparation Hub</h1>
    <p class="page-subtitle">Learn fundamentals and practice quiz questions to evaluate your progress.</p>
    
    <div class="prep-layout">
      <!-- Left side Topics select list -->
      <div class="prep-topics-list">
        <button class="prep-topic-btn ${STATE.currentPrepTopic === 'aptitude' ? 'active' : ''}" data-topic="aptitude">
          <i data-lucide="percent"></i>
          <span>Quantitative Aptitude</span>
        </button>
        <button class="prep-topic-btn ${STATE.currentPrepTopic === 'dsa' ? 'active' : ''}" data-topic="dsa">
          <i data-lucide="binary"></i>
          <span>Data Structures</span>
        </button>
        <button class="prep-topic-btn ${STATE.currentPrepTopic === 'technical' ? 'active' : ''}" data-topic="technical">
          <i data-lucide="database"></i>
          <span>Technical (Core CS)</span>
        </button>
        <button class="prep-topic-btn ${STATE.currentPrepTopic === 'hr' ? 'active' : ''}" data-topic="hr">
          <i data-lucide="users"></i>
          <span>HR & Behavioral</span>
        </button>
      </div>

      <!-- Right side Study Material / Quizzes -->
      <div>
        <div class="prep-content-tabs">
          <button class="prep-tab-btn ${STATE.currentPrepTab === 'notes' ? 'active' : ''}" data-tab="notes">Study Notes</button>
          <button class="prep-tab-btn ${STATE.currentPrepTab === 'quiz' ? 'active' : ''}" data-tab="quiz">Practice Quiz</button>
        </div>

        <div class="glass-card">
          ${STATE.currentPrepTab === 'notes' 
            ? `<div class="notes-container">${currentTopicData.notes}</div>`
            : renderQuizPanelHTML(STATE.currentPrepTopic)
          }
        </div>
      </div>
    </div>
  `;

  // Attach topic change listeners
  container.querySelectorAll('.prep-topic-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      STATE.currentPrepTopic = btn.getAttribute('data-topic');
      renderPrepView(container);
      saveState();
    });
  });

  // Attach tab change listeners
  container.querySelectorAll('.prep-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      STATE.currentPrepTab = btn.getAttribute('data-tab');
      renderPrepView(container);
      saveState();
    });
  });

  // Attach Quiz listeners if active
  if (STATE.currentPrepTab === 'quiz') {
    attachQuizListeners(container);
  }
}

function renderQuizPanelHTML(topic) {
  const currentTopicData = PREP_TOPICS[topic];
  const qIndex = STATE.activeQuizQuestion[topic] || 0;
  
  if (qIndex >= currentTopicData.quiz.length) {
    // Quiz completed
    const finalScore = STATE.quizScores[topic] || 0;
    return `
      <div class="quiz-panel" style="text-align: center; padding: 3rem 1rem; align-items: center; justify-content: center;">
        <i data-lucide="award" style="width: 64px; height: 64px; color: var(--accent-secondary); margin-bottom: 1.5rem;"></i>
        <h2>Quiz Completed!</h2>
        <p style="color: var(--text-secondary); margin-top: 0.5rem; margin-bottom: 1.5rem;">
          Your final score is <strong style="font-size: 1.5rem; color: #fff;">${finalScore} / ${currentTopicData.quiz.length}</strong>
        </p>
        <button class="btn btn-primary" id="btn-reset-quiz">Retake Quiz</button>
      </div>
    `;
  }

  const question = currentTopicData.quiz[qIndex];
  const selectedAnsIndex = STATE.quizUserAnswers[question.id];
  const isAnswered = selectedAnsIndex !== undefined;

  return `
    <div class="quiz-panel">
      <div style="display: flex; justify-content: space-between; border-bottom: 1px solid var(--glass-border); padding-bottom: 1rem; margin-bottom: 1rem;">
        <h4 style="color: var(--accent-secondary); font-weight: 600;">Question ${qIndex + 1} of ${currentTopicData.quiz.length}</h4>
        <span style="font-size: 0.9rem; color: var(--text-muted);">Current Score: ${STATE.quizScores[topic] || 0}</span>
      </div>

      <div class="quiz-question-card">
        <h3 class="quiz-question-header">${question.question}</h3>
        
        <div class="quiz-options">
          ${question.options.map((opt, oIndex) => {
            let optClass = '';
            if (isAnswered) {
              if (oIndex === question.answer) {
                optClass = 'correct'; // Show green for correct answer
              } else if (oIndex === selectedAnsIndex) {
                optClass = 'incorrect'; // Show red for selected incorrect answer
              }
            } else if (selectedAnsIndex === oIndex) {
              optClass = 'selected';
            }

            return `
              <div class="quiz-option ${optClass}" data-index="${oIndex}">
                <div class="option-letter">${String.fromCharCode(65 + oIndex)}</div>
                <span>${opt}</span>
              </div>
            `;
          }).join('')}
        </div>

        ${isAnswered ? `
          <div class="quiz-explanation">
            <strong>Explanation:</strong> ${question.explanation}
          </div>
        ` : ''}

        <div class="quiz-actions">
          <div></div>
          ${isAnswered ? `
            <button class="btn btn-primary" id="btn-next-question">
              ${qIndex === currentTopicData.quiz.length - 1 ? 'Finish Quiz' : 'Next Question <i data-lucide="arrow-right"></i>'}
            </button>
          ` : `
            <button class="btn btn-secondary" id="btn-submit-answer" disabled>Submit Answer</button>
          `}
        </div>
      </div>
    </div>
  `;
}

function attachQuizListeners(container) {
  const topic = STATE.currentPrepTopic;
  const currentTopicData = PREP_TOPICS[topic];
  const qIndex = STATE.activeQuizQuestion[topic] || 0;
  const question = currentTopicData.quiz[qIndex];

  let selectedIdx = undefined;

  // Options hover / select
  container.querySelectorAll('.quiz-option').forEach(opt => {
    opt.addEventListener('click', () => {
      // If already answered, do nothing
      if (STATE.quizUserAnswers[question.id] !== undefined) return;

      container.querySelectorAll('.quiz-option').forEach(o => o.classList.remove('selected'));
      opt.classList.add('selected');
      selectedIdx = parseInt(opt.getAttribute('data-index'), 10);
      
      const submitBtn = document.getElementById('btn-submit-answer');
      if (submitBtn) {
        submitBtn.removeAttribute('disabled');
        submitBtn.classList.remove('btn-secondary');
        submitBtn.classList.add('btn-primary');
      }
    });
  });

  // Submit Answer
  const submitBtn = document.getElementById('btn-submit-answer');
  if (submitBtn) {
    submitBtn.addEventListener('click', () => {
      if (selectedIdx === undefined) return;
      
      // Save user answer
      STATE.quizUserAnswers[question.id] = selectedIdx;
      
      // Calculate score
      if (selectedIdx === question.answer) {
        STATE.quizScores[topic] = (STATE.quizScores[topic] || 0) + 1;
      }

      renderPrepView(container);
      saveState();
    });
  }

  // Next Question
  const nextBtn = document.getElementById('btn-next-question');
  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      STATE.activeQuizQuestion[topic] = qIndex + 1;
      renderPrepView(container);
      saveState();
    });
  }

  // Reset Quiz
  const resetBtn = document.getElementById('btn-reset-quiz');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      STATE.activeQuizQuestion[topic] = 0;
      STATE.quizScores[topic] = 0;
      // Remove all user answers for this topic
      currentTopicData.quiz.forEach(q => {
        delete STATE.quizUserAnswers[q.id];
      });
      renderPrepView(container);
      saveState();
    });
  }
}

/* ==========================================================================
   4. DEDICATED DSA SHEET VIEW
   ========================================================================== */
function renderDSAView(container) {
  // Calculate completion percentage
  let totalProblems = 0;
  let completedCount = 0;
  
  DSA_SHEET.forEach(category => {
    category.problems.forEach(prob => {
      totalProblems++;
      if (STATE.dsaCheckedProblems[prob.id]) {
        completedCount++;
      }
    });
  });

  const percent = totalProblems > 0 ? Math.round((completedCount / totalProblems) * 100) : 0;

  container.innerHTML = `
    <div class="dsa-header-block">
      <div>
        <h1 class="page-title">Dynamic DSA Prep Sheet</h1>
        <p class="page-subtitle" style="margin-bottom:0;">Solve topic-wise standard questions, take notes, and track your metrics.</p>
      </div>

      <!-- Interactive Progress Card -->
      <div class="glass-card progress-section" style="padding: 1.25rem 1.75rem;">
        <div class="progress-labels">
          <span>Overall Progress</span>
          <strong>${percent}% (${completedCount}/${totalProblems})</strong>
        </div>
        <div class="progress-bar-container">
          <div class="progress-bar-fill" style="width: ${percent}%;"></div>
        </div>
      </div>
    </div>

    <!-- Category lists -->
    <div class="dsa-lists-container">
      ${DSA_SHEET.map(cat => {
        return `
          <div class="glass-card dsa-category-section">
            <h3 class="dsa-category-title">
              <i data-lucide="check-square" style="color: var(--accent-secondary); width: 20px;"></i>
              ${cat.category}
            </h3>
            
            <table class="dsa-table">
              <thead>
                <tr>
                  <th class="dsa-checkbox-col">Status</th>
                  <th>Problem Name</th>
                  <th>Difficulty</th>
                  <th>Practice Links</th>
                  <th>Revision Notes</th>
                </tr>
              </thead>
              <tbody>
                ${cat.problems.map(prob => {
                  const isChecked = !!STATE.dsaCheckedProblems[prob.id];
                  const userNote = STATE.dsaNotes[prob.id] || '';
                  
                  let diffBadge = 'badge-secondary';
                  if (prob.difficulty === 'Easy') diffBadge = 'badge-success';
                  else if (prob.difficulty === 'Medium') diffBadge = 'badge-warning';
                  else if (prob.difficulty === 'Hard') diffBadge = 'badge-error';

                  return `
                    <tr data-id="${prob.id}">
                      <td class="dsa-checkbox-col">
                        <div class="custom-checkbox ${isChecked ? 'checked' : ''}" data-prob-id="${prob.id}">
                          ${isChecked ? '<i data-lucide="check"></i>' : ''}
                        </div>
                      </td>
                      <td>
                        <span class="dsa-problem-title">${prob.name}</span>
                      </td>
                      <td>
                        <span class="badge ${diffBadge}">${prob.difficulty}</span>
                      </td>
                      <td>
                        <div style="display: flex; gap: 0.75rem;">
                          <a href="${prob.link}" target="_blank" class="btn btn-outline" style="padding: 0.35rem 0.75rem; font-size: 0.8rem; border-radius: 6px;">
                            <i data-lucide="external-link" style="width: 12px;"></i> Solve (${prob.platform})
                          </a>
                          <a href="${prob.video}" target="_blank" class="btn btn-secondary" style="padding: 0.35rem 0.75rem; font-size: 0.8rem; border-radius: 6px;">
                            <i data-lucide="play" style="width: 12px; color: #ef4444;"></i> Video
                          </a>
                        </div>
                      </td>
                      <td>
                        <input type="text" class="dsa-notes-input" data-prob-id="${prob.id}" placeholder="Double click or type revision notes here..." value="${userNote}">
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        `;
      }).join('')}
    </div>
  `;

  // Attach Checkbox toggles
  container.querySelectorAll('.custom-checkbox').forEach(checkbox => {
    checkbox.addEventListener('click', () => {
      const probId = checkbox.getAttribute('data-prob-id');
      STATE.dsaCheckedProblems[probId] = !STATE.dsaCheckedProblems[probId];
      renderDSAView(container);
      saveState();
    });
  });

  // Attach Notes text inputs
  container.querySelectorAll('.dsa-notes-input').forEach(input => {
    const probId = input.getAttribute('data-prob-id');
    
    // Save notes on blur
    input.addEventListener('blur', () => {
      STATE.dsaNotes[probId] = input.value;
      saveState();
    });
    
    // Save on Enter key
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        STATE.dsaNotes[probId] = input.value;
        input.blur();
        saveState();
      }
    });
  });
}

/* ==========================================================================
   FORM MODALS & SUBMISSIONS
   ========================================================================== */
function openApplyModal(job) {
  const modal = document.getElementById('apply-modal');
  const jobTitle = document.getElementById('modal-job-title');
  const jobIdField = document.getElementById('apply-job-id');
  
  if (!modal || !job) return;

  jobTitle.textContent = `Apply for ${job.title} at ${job.company}`;
  jobIdField.value = job.id;
  
  // Clear previous values/errors
  document.getElementById('apply-name').value = '';
  document.getElementById('apply-email').value = '';
  document.getElementById('apply-phone').value = '';
  document.getElementById('apply-portfolio').value = '';
  document.getElementById('apply-experience').value = '';
  clearAllFormErrors();

  modal.style.display = 'flex';
}

function closeApplyModal() {
  const modal = document.getElementById('apply-modal');
  if (modal) modal.style.display = 'none';
}

function clearAllFormErrors() {
  document.querySelectorAll('.form-error').forEach(err => err.style.display = 'none');
}

function openSuccessModal() {
  const successModal = document.getElementById('success-modal');
  if (successModal) {
    successModal.style.display = 'flex';
    // Load checkmark
    setTimeout(() => {
      if (window.lucide) window.lucide.createIcons();
    }, 20);
  }
}

function closeSuccessModal() {
  const successModal = document.getElementById('success-modal');
  if (successModal) successModal.style.display = 'none';
}

function handleApplySubmit(e) {
  e.preventDefault();
  clearAllFormErrors();

  const nameVal = document.getElementById('apply-name').value;
  const emailVal = document.getElementById('apply-email').value;
  const phoneVal = document.getElementById('apply-phone').value;
  const portfolioVal = document.getElementById('apply-portfolio').value;
  const expVal = document.getElementById('apply-experience').value;
  const jobId = document.getElementById('apply-job-id').value;

  let isValid = true;

  if (!isValidLength(nameVal, 3)) {
    document.getElementById('err-name').style.display = 'block';
    isValid = false;
  }
  if (!isValidEmail(emailVal)) {
    document.getElementById('err-email').style.display = 'block';
    isValid = false;
  }
  if (!isValidPhoneNumber(phoneVal)) {
    document.getElementById('err-phone').style.display = 'block';
    isValid = false;
  }
  if (portfolioVal && !isValidUrl(portfolioVal)) {
    document.getElementById('err-portfolio').style.display = 'block';
    isValid = false;
  }
  if (!expVal) {
    document.getElementById('err-experience').style.display = 'block';
    isValid = false;
  }

  if (!isValid) return;

  // Submit is valid!
  // Save application to state
  if (!STATE.appliedJobs.includes(jobId)) {
    STATE.appliedJobs.push(jobId);
  }

  closeApplyModal();
  saveState();
  openSuccessModal();
  renderActiveView(); // Refresh list to show "Applied" badge
}

/* ==========================================================================
   AUTHENTICATION STATE & GOOGLE SIGN-IN MOCK
   ========================================================================== */
function renderAuthSection() {
  const authSection = document.getElementById('sidebar-auth-section');
  if (!authSection) return;

  if (STATE.user) {
    authSection.innerHTML = `
      <div class="user-badge" style="width: 100%; display: flex; justify-content: space-between; align-items: center;">
        <div style="display: flex; align-items: center; gap: 0.75rem;">
          <div class="user-avatar" style="background: var(--accent-primary-glow); border: 2px solid var(--accent-primary); width: 38px; height: 38px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 600; color: #fff;">
            ${STATE.user.avatar}
          </div>
          <div class="user-info">
            <h5 style="font-size: 0.9rem; font-weight: 600; text-align: left;">${STATE.user.name}</h5>
            <p style="font-size: 0.75rem; color: var(--text-muted); text-align: left;">${STATE.user.email}</p>
          </div>
        </div>
        <button id="btn-auth-signout" title="Sign Out" style="background: transparent; border: none; color: var(--text-muted); cursor: pointer; transition: var(--transition-smooth); display: flex; align-items: center; justify-content: center;">
          <i data-lucide="log-out" style="width: 16px; height: 16px;"></i>
        </button>
      </div>
    `;

    document.getElementById('btn-auth-signout').addEventListener('click', () => {
      STATE.user = null;
      renderAuthSection();
      saveState();
      // Auto-fill forms if they are open
      const emailField = document.getElementById('apply-email');
      const nameField = document.getElementById('apply-name');
      if (emailField) emailField.value = '';
      if (nameField) nameField.value = '';
    });
  } else {
    authSection.innerHTML = `
      <button class="btn btn-primary" id="btn-google-signin" style="width: 100%; display: flex; align-items: center; justify-content: center; gap: 0.5rem;">
        <svg viewBox="0 0 24 24" width="16" height="16" style="display: block;">
          <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
          <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
          <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/>
          <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335"/>
        </svg>
        <span>Sign in with Google</span>
      </button>
    `;

    document.getElementById('btn-google-signin').addEventListener('click', () => {
      document.getElementById('google-auth-modal').style.display = 'flex';
    });
  }

  // Refresh icons
  if (window.lucide) window.lucide.createIcons();
}

function closeGoogleModal() {
  document.getElementById('google-auth-modal').style.display = 'none';
}

/* ==========================================================================
   INITIALIZATION
   ========================================================================== */
document.addEventListener('DOMContentLoaded', () => {
  // Load localstorage state
  loadState();

  // Draw authentication block in sidebar
  renderAuthSection();

  // Initialize theme toggle representation
  applyTheme();

  // Attach theme toggle click handler
  document.getElementById('theme-toggle').addEventListener('click', () => {
    STATE.theme = STATE.theme === 'dark' ? 'light' : 'dark';
    applyTheme();
    saveState();
  });

  // Attach Sidebar listeners
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', (e) => {
      const view = item.getAttribute('data-view');
      navigateTo(view);
    });
  });

  // Modal event listeners
  document.getElementById('modal-close-btn').addEventListener('click', closeApplyModal);
  document.getElementById('apply-cancel-btn').addEventListener('click', closeApplyModal);
  document.getElementById('success-ok-btn').addEventListener('click', closeSuccessModal);
  document.getElementById('google-close-btn').addEventListener('click', closeGoogleModal);
  
  // Google Selector click listener
  document.querySelectorAll('.google-acc-row').forEach(row => {
    row.addEventListener('click', () => {
      const email = row.getAttribute('data-email');
      const name = row.getAttribute('data-name');
      const avatar = row.getAttribute('data-avatar');

      STATE.user = { email, name, avatar };
      closeGoogleModal();
      renderAuthSection();
      saveState();

      // Pre-fill application name and email if fields are present
      const emailField = document.getElementById('apply-email');
      const nameField = document.getElementById('apply-name');
      if (emailField) emailField.value = email;
      if (nameField) nameField.value = name;
    });
  });

  // Form Submit
  document.getElementById('apply-form').addEventListener('submit', handleApplySubmit);

  // Close modals clicking on overlay
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        overlay.style.display = 'none';
      }
    });
  });

  // Render initial page view
  renderActiveView();
});
