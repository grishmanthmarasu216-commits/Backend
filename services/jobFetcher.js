const axios = require('axios');
const Job = require('../models/Job');

const extractSkills = (description) => {
  const techKeywords = ['React', 'Node', 'JavaScript', 'TypeScript', 'Python', 'Java', 'C++', 'C#', 'Ruby', 'Go', 'AWS', 'Docker', 'Kubernetes', 'SQL', 'NoSQL', 'MongoDB', 'Express', 'Vue', 'Angular', 'Next.js', 'NestJS', 'GraphQL', 'REST'];
  const extracted = [];
  const descLower = description.toLowerCase();
  
  for (const keyword of techKeywords) {
    if (descLower.includes(keyword.toLowerCase())) {
      extracted.push(keyword);
    }
  }
  return extracted;
};

const fetchJobs = async () => {
  try {
    const appId = process.env.ADZUNA_APP_ID;
    const appKey = process.env.ADZUNA_APP_KEY;

    if (!appId || !appKey || appId === 'your_app_id') {
      console.warn('Adzuna API keys are missing or invalid. Skipping fetch.');
      return;
    }

    console.log('Fetching jobs from Adzuna API...');
    let allJobs = [];
    
    // Fetch purely software engineering and development roles
    const searchQueries = [
      'software engineer', 
      'full stack developer', 
      'backend developer', 
      'frontend developer', 
      'react developer',
      'python developer',
      'java developer',
      'devops engineer',
      'machine learning engineer',
      'artificial intelligence'
    ];
    
    const pagesToFetch = 2; // 2 pages per query (100 jobs) = 800 total possible jobs
    
    for (const query of searchQueries) {
      for (let page = 1; page <= pagesToFetch; page++) {
        try {
          const response = await axios.get(`https://api.adzuna.com/v1/api/jobs/us/search/${page}`, {
            params: {
              app_id: appId,
              app_key: appKey,
              results_per_page: 50,
              what: query,
              category: 'it-jobs', // strictly lock to IT/Tech category
              sort_by: 'date',
              max_days_old: 5, // expand to 5 days to get maximum software jobs
              'content-type': 'application/json'
            }
          });

          if (response.data && response.data.results) {
            // Filter out obvious noise that sometimes slips through Adzuna
            const softwareJobs = response.data.results.filter(job => {
              const title = job.title.toLowerCase();
              return !title.includes('nurse') && !title.includes('rn') && !title.includes('health') && !title.includes('medical') && !title.includes('therapist');
            });
            allJobs = allJobs.concat(softwareJobs);
            console.log(`Fetched page ${page} for '${query}': ${softwareJobs.length} jobs`);
          }
        } catch (err) {
          console.error(`Error fetching page ${page} for '${query}':`, err.message);
        }
      }
    }

    console.log(`Total jobs fetched from Adzuna: ${allJobs.length}`);

    if (allJobs.length > 0) {
      let added = 0;
      let updated = 0;

      for (const job of allJobs) {
        const locLower = (job.location && job.location.display_name ? job.location.display_name : '').toLowerCase();
        const descLower = (job.description || '').toLowerCase();
        
        let jobType = 'on-site';
        if (locLower.includes('remote') || descLower.includes('remote') || locLower.includes('anywhere')) {
          jobType = 'remote';
        } else if (locLower.includes('hybrid') || descLower.includes('hybrid')) {
          jobType = 'hybrid';
        }

        let salary = 'Not disclosed';
        if (job.salary_min && job.salary_max) {
           salary = `$${Math.round(job.salary_min/1000)}k - $${Math.round(job.salary_max/1000)}k`;
        } else if (job.salary_min) {
           salary = `$${Math.round(job.salary_min/1000)}k+`;
        }

        const newJob = {
          title: job.title,
          company: job.company && job.company.display_name ? job.company.display_name : 'Unknown Company',
          location: job.location && job.location.display_name ? job.location.display_name : 'United States',
          salary: salary,
          job_type: jobType,
          skills_required: extractSkills(job.description || ''),
          description: job.description || '',
          apply_link: job.redirect_url,
          source: 'Adzuna',
          created_at: new Date(job.created || Date.now())
        };

        try {
          const result = await Job.updateOne(
            { title: newJob.title, company: newJob.company },
            { $setOnInsert: newJob }, 
            { upsert: true }
          );

          if (result.upsertedCount > 0) {
            added++;
          } else {
            updated++;
          }
        } catch (dbErr) {
          if (dbErr.code !== 11000) {
            console.error('Database error during job upsert:', dbErr.message);
          }
        }
      }
      
      console.log(`Job fetch complete. Added: ${added}, Checked: ${updated}`);
      
      // Delete outdated jobs (older than 72 hours to match API query)
      // IMPORTANT: Only delete jobs that haven't been interacted with by the user!
      const seventyTwoHoursAgo = new Date(Date.now() - 72 * 60 * 60 * 1000);
      const deleteResult = await Job.deleteMany({ 
        created_at: { $lt: seventyTwoHoursAgo },
        userStatus: 'New' 
      });
      console.log(`Deleted ${deleteResult.deletedCount} outdated untouched jobs.`);
    }

  } catch (error) {
    console.error('Failed to fetch jobs from API:', error.message);
  }
};

module.exports = { fetchJobs };
