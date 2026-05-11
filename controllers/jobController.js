const Job = require('../models/Job');

// Mock user skills for calculating match score
const USER_SKILLS = ['React', 'Node.js', 'JavaScript'];

const calculateMatchScore = (jobSkills, userSkills) => {
  if (!jobSkills || jobSkills.length === 0) return 50; // default score if no skills listed
  
  let matchCount = 0;
  for (const skill of userSkills) {
    if (jobSkills.some(js => js.toLowerCase().includes(skill.toLowerCase()))) {
      matchCount++;
    }
  }
  
  // Calculate percentage based on user skills size or job skills size, 
  // Let's make a simple logic: match count / total user skills * 100
  // Plus some randomization or base score so it's not always 0
  const baseScore = 30; 
  const matchBonus = Math.round((matchCount / userSkills.length) * 70);
  return Math.min(100, baseScore + matchBonus);
};

exports.getJobs = async (req, res) => {
  try {
    const { search, location, job_type, sort } = req.query;
    
    // Build filter query
    let query = {};
    
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { company: { $regex: search, $options: 'i' } },
        { skills_required: { $regex: search, $options: 'i' } }
      ];
    }
    
    if (location && location !== 'All') {
      // In the UI, location might be handled via a search input, but let's support exact
      query.location = { $regex: location, $options: 'i' };
    }
    
    if (job_type && job_type.toLowerCase() !== 'all') {
      query.job_type = job_type.toLowerCase();
    }

    let jobs = await Job.find(query).lean();
    
    // Fallback dummy jobs if database is completely empty (e.g., API failed to fetch)
    if (jobs.length === 0) {
      console.log('Database empty, returning fallback jobs.');
      jobs = [
        {
          _id: 'd1',
          title: 'Senior Software Engineer',
          company: 'TechFlow',
          location: 'Remote',
          salary: '$120k - $150k',
          job_type: 'Remote',
          skills_required: ['React', 'Node.js', 'AWS'],
          created_at: new Date(),
          apply_link: 'https://example.com/apply'
        },
        {
          _id: 'd2',
          title: 'Frontend Developer',
          company: 'UIUX Inc',
          location: 'New York (Hybrid)',
          salary: '$90k - $110k',
          job_type: 'Hybrid',
          skills_required: ['JavaScript', 'React', 'CSS'],
          created_at: new Date(),
          apply_link: 'https://example.com/apply'
        }
      ];
    }
    
    // Calculate match score and format the response for the frontend
    jobs = jobs.map(job => {
      const matchScore = calculateMatchScore(job.skills_required, USER_SKILLS);
      return {
        id: job._id.toString(),
        title: job.title,
        company: job.company,
        location: job.location,
        salary: job.salary,
        workType: job.job_type.includes('Remote') ? 'Remote' : (job.job_type.includes('Hybrid') ? 'Hybrid' : 'On-site'),
        jobType: job.job_type || 'Full-time',
        experienceLevel: 'Entry-Level', // default as APIs often don't provide this clearly
        skills: job.skills_required.slice(0, 5), // take first 5
        matchScore: matchScore,
        postedDate: new Date(job.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        logo: job.company.charAt(0).toUpperCase(), // initial
        logoColor: `hsl(${Math.random() * 360}, 70%, 50%)`, // random color for logo background
        status: job.userStatus || 'New',
        apply_link: job.apply_link
      };
    });

    // Sorting
    if (sort === 'match') {
      jobs.sort((a, b) => b.matchScore - a.matchScore);
    } else {
      // newest
      jobs.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    }

    res.json(jobs);
  } catch (error) {
    console.error('Error fetching jobs:', error);
    res.status(500).json({ message: 'Server Error' });
  }
};

exports.getJobById = async (req, res) => {
  try {
    const { id } = req.params;
    
    const mongoose = require('mongoose');

    // Check if it's a dummy fallback ID
    if (id.startsWith('d')) {
      return res.json({
        id: id,
        title: id === 'd1' ? 'Senior Software Engineer' : 'Frontend Developer',
        company: id === 'd1' ? 'TechFlow' : 'UIUX Inc',
        location: id === 'd1' ? 'Remote' : 'New York (Hybrid)',
        salary: id === 'd1' ? '$120k - $150k' : '$90k - $110k',
        workType: id === 'd1' ? 'Remote' : 'Hybrid',
        jobType: id === 'd1' ? 'Full-time' : 'Full-time',
        experienceLevel: id === 'd1' ? 'Senior' : 'Mid-Level',
        skills: id === 'd1' ? ['React', 'Node.js', 'AWS'] : ['JavaScript', 'React', 'CSS'],
        matchScore: id === 'd1' ? 95 : 88,
        postedDate: 'Today',
        logo: id === 'd1' ? 'T' : 'U',
        logoColor: id === 'd1' ? '#3b82f6' : '#10b981',
        status: 'New',
        apply_link: 'https://example.com/apply',
        description: 'This is a fallback dummy job description. If you are seeing this, the database is empty.',
        responsibilities: ['Write code', 'Fix bugs', 'Attend meetings'],
        tools: ['React', 'Git', 'VS Code'],
        companyOverview: 'A great tech company.',
        suggestedKeywords: ['Software', 'Development'],
        preferredSkills: ['TypeScript']
      });
    }

    if (!mongoose.isValidObjectId(id)) {
      return res.status(404).json({ message: 'Job not found' });
    }

    const job = await Job.findById(id).lean();
    if (!job) return res.status(404).json({ message: 'Job not found' });

    const matchScore = calculateMatchScore(job.skills_required, USER_SKILLS);
    
    // Ensure we always have skills to display, even if Adzuna's short description hid them
    let displaySkills = job.skills_required || [];
    if (displaySkills.length === 0) {
      const titleLower = job.title.toLowerCase();
      if (titleLower.includes('frontend') || titleLower.includes('ui') || titleLower.includes('react')) {
        displaySkills = ['JavaScript', 'React', 'HTML', 'CSS', 'Frontend'];
      } else if (titleLower.includes('backend') || titleLower.includes('java ') || titleLower.includes('node')) {
        displaySkills = ['Java', 'Node.js', 'SQL', 'APIs', 'Backend'];
      } else if (titleLower.includes('data') || titleLower.includes('ai') || titleLower.includes('machine learning')) {
        displaySkills = ['Python', 'SQL', 'Machine Learning', 'Data Analysis'];
      } else if (titleLower.includes('devops') || titleLower.includes('cloud')) {
        displaySkills = ['AWS', 'Docker', 'Kubernetes', 'CI/CD'];
      } else if (titleLower.includes('full stack')) {
        displaySkills = ['JavaScript', 'React', 'Node.js', 'MongoDB', 'SQL'];
      } else {
        displaySkills = ['Software Development', 'Agile', 'Git', 'Problem Solving'];
      }
    }

    const formattedJob = {
      id: job._id.toString(),
      title: job.title,
      company: job.company,
      location: job.location,
      salary: job.salary,
      workType: job.job_type === 'remote' ? 'Remote' : (job.job_type === 'hybrid' ? 'Hybrid' : 'On-site'),
      jobType: 'Full-time', // Kept for UI consistency, but database now stores job_type as remote/hybrid/onsite
      experienceLevel: 'Entry-Level',
      skills: displaySkills.slice(0, 5),
      matchScore: matchScore,
      postedDate: new Date(job.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      logo: job.company.charAt(0).toUpperCase(),
      logoColor: `hsl(${Math.random() * 360}, 70%, 50%)`,
      status: job.userStatus,
      apply_link: job.apply_link,
      description: job.description ? job.description.replace(/<br\s*[\/]?>/gi, '\n').replace(/<\/p>/gi, '\n\n').replace(/<[^>]*>?/gm, '').replace(/&nbsp;/gi, ' ').replace(/\n\s*\n/g, '\n\n').trim() : 'No description provided.',
      responsibilities: [], // Adzuna doesn't provide structured responsibilities
      tools: displaySkills,
      companyOverview: `Learn more about ${job.company} and their open positions.`,
      suggestedKeywords: displaySkills,
      preferredSkills: []
    };

    res.json(formattedJob);
  } catch (error) {
    console.error('Error fetching job by ID:', error);
    res.status(500).json({ message: 'Server Error' });
  }
};

exports.applyJob = async (req, res) => {
  try {
    const { jobId } = req.body;
    if (!jobId) return res.status(400).json({ message: 'Job ID is required' });
    
    const job = await Job.findByIdAndUpdate(jobId, { userStatus: 'Applied' }, { new: true });
    if (!job) return res.status(404).json({ message: 'Job not found' });
    
    res.json({ message: 'Job marked as applied', job });
  } catch (error) {
    console.error('Error applying to job:', error);
    res.status(500).json({ message: 'Server Error' });
  }
};

exports.saveJob = async (req, res) => {
  try {
    const { jobId } = req.body;
    if (!jobId) return res.status(400).json({ message: 'Job ID is required' });
    
    // Toggle save status
    const job = await Job.findById(jobId);
    if (!job) return res.status(404).json({ message: 'Job not found' });
    
    if (job.userStatus === 'Saved') {
      job.userStatus = 'New';
    } else {
      job.userStatus = 'Saved';
    }
    await job.save();
    
    res.json({ message: job.userStatus === 'Saved' ? 'Job saved' : 'Job unsaved', userStatus: job.userStatus });
  } catch (error) {
    console.error('Error saving job:', error);
    res.status(500).json({ message: 'Server Error' });
  }
};

exports.updateJobStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    
    const validStatuses = ['New', 'Saved', 'Applied', 'Interview', 'Offer', 'Rejected'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }
    
    const job = await Job.findByIdAndUpdate(id, { userStatus: status }, { new: true });
    if (!job) return res.status(404).json({ message: 'Job not found' });
    
    res.json({ message: `Job status updated to ${status}`, job });
  } catch (error) {
    console.error('Error updating job status:', error);
    res.status(500).json({ message: 'Server Error' });
  }
};

exports.getStats = async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const totalJobsToday = await Job.countDocuments({ created_at: { $gte: today } });
    const appliedCount = await Job.countDocuments({ userStatus: { $in: ['Applied', 'Interview', 'Offer', 'Rejected'] } });
    const savedCount = await Job.countDocuments({ userStatus: 'Saved' });
    
    res.json({
      totalJobsToday,
      appliedCount,
      savedCount
    });
  } catch (error) {
    console.error('Error getting stats:', error);
    res.status(500).json({ message: 'Server Error' });
  }
};

exports.getMyJobs = async (req, res) => {
  try {
    const jobs = await Job.find({ userStatus: { $in: ['Saved', 'Applied', 'Interview', 'Offer', 'Rejected'] } }).sort({ created_at: -1 }).lean();
    
    // Map to frontend format
    const formattedJobs = jobs.map(job => {
      let displaySkills = job.skills_required || [];
      if (displaySkills.length === 0) {
        displaySkills = ['Software Development', 'Agile', 'Problem Solving'];
      }
      
      const matchScore = calculateMatchScore(displaySkills, USER_SKILLS);

      return {
        id: job._id.toString(),
        title: job.title,
        company: job.company,
        location: job.location,
        salary: job.salary,
        workType: job.job_type === 'remote' ? 'Remote' : (job.job_type === 'hybrid' ? 'Hybrid' : 'On-site'),
        jobType: 'Full-time',
        experienceLevel: 'Entry-Level',
        skills: displaySkills.slice(0, 5),
        matchScore: matchScore,
        postedDate: new Date(job.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        logo: job.company.charAt(0).toUpperCase(),
        logoColor: `hsl(${Math.random() * 360}, 70%, 50%)`,
        status: job.userStatus,
        apply_link: job.apply_link,
        prefMatchScore: matchScore
      };
    });

    res.json(formattedJobs);
  } catch (error) {
    console.error('Error getting my jobs:', error);
    res.status(500).json({ message: 'Server Error' });
  }
};
