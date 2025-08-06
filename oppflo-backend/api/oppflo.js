// api/oppflo.js - Vercel serverless function
export default async function handler(req, res) {
  // Enable CORS for your extension
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  // Handle preflight requests
  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  // Only allow POST requests
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { action, data } = req.body;

    switch (action) {
      case 'generateCoverLetter':
        const coverLetter = await generateCoverLetter(data);
        return res.status(200).json({ content: coverLetter });

      case 'analyzeResume':
        const analysis = await analyzeResume(data);
        return res.status(200).json(analysis);

      case 'enhanceAnswer':
        const answer = await enhanceAnswer(data);
        return res.status(200).json(answer);

      default:
        return res.status(400).json({ error: 'Invalid action' });
    }
  } catch (error) {
    console.error('API Error:', error);
    return res.status(500).json({ 
      error: 'Internal server error',
      fallback: true // Signal to extension to use fallback
    });
  }
}

async function generateCoverLetter(data) {
  const { jobDescription, userProfile } = data;
  
  const prompt = `You are an expert cover letter writer specializing in creator economy roles. Create a compelling cover letter for this job:

Job Description: ${jobDescription}

Applicant Profile:
- Name: ${userProfile.fullName || 'Your Name'}
- Email: ${userProfile.email || 'your.email@example.com'}
- Total Reach: ${calculateTotalReach(userProfile)} followers/connections
- Portfolio: ${userProfile.portfolio || 'Not provided'}

Create a professional yet authentic cover letter that:
1. Opens with a specific achievement related to the role
2. Uses quantified metrics from their creator work
3. Connects creator skills to business outcomes
4. Shows understanding of the company/role
5. Ends with a confident call-to-action

Keep it 3-4 paragraphs, professional yet personable.`;

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.CLAUDE_API_KEY, // Set in Vercel environment
      },
      body: JSON.stringify({
        model: "claude-3-5-sonnet-20241022",
        max_tokens: 1200,
        messages: [{ role: "user", content: prompt }]
      })
    });

    const responseData = await response.json();
    return responseData.content[0].text;
  } catch (error) {
    console.error('Claude API Error:', error);
    // Fallback to template-based generation
    return generateFallbackCoverLetter(userProfile, jobDescription);
  }
}

async function analyzeResume(data) {
  const { resumeText } = data;
  
  const prompt = `You are an expert ATS analyst specializing in creator economy roles. Analyze this resume:

${resumeText}

Provide analysis focused on:
1. ATS compatibility score (0-100)
2. Quantification opportunities
3. Creator-to-business value translation
4. AI-first optimization for modern ATS systems

Return response in this exact format:
ATS Score: [number]
Analysis: [detailed feedback with specific improvements]`;

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.CLAUDE_API_KEY,
      },
      body: JSON.stringify({
        model: "claude-3-5-sonnet-20241022",
        max_tokens: 1000,
        messages: [{ role: "user", content: prompt }]
      })
    });

    const responseData = await response.json();
    const analysisText = responseData.content[0].text;
    
    // Parse the response
    const scoreMatch = analysisText.match(/ATS Score:\s*(\d+)/i);
    const score = scoreMatch ? parseInt(scoreMatch[1]) : 75;
    
    const suggestions = analysisText.replace(/ATS Score:\s*\d+/i, '').trim();
    
    return { score, suggestions };
  } catch (error) {
    console.error('Claude API Error:', error);
    return generateFallbackResumeAnalysis(resumeText);
  }
}

async function enhanceAnswer(data) {
  const { question, jobContext, userProfile } = data;
  
  const prompt = `You are an expert at answering job application questions for creator economy professionals.

Question: ${question}
${jobContext ? `Job Context: ${jobContext}` : ''}

Create a compelling answer that:
1. Directly addresses the question
2. Incorporates quantified creator achievements
3. Connects creator skills to business outcomes
4. Shows growth mindset

Also rate the answer strength: Strong/Average/Weak

Format:
Rating: [Strong/Average/Weak]
Answer: [detailed answer]`;

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.CLAUDE_API_KEY,
      },
      body: JSON.stringify({
        model: "claude-3-5-sonnet-20241022",
        max_tokens: 800,
        messages: [{ role: "user", content: prompt }]
      })
    });

    const responseData = await response.json();
    const responseText = responseData.content[0].text;
    
    const ratingMatch = responseText.match(/Rating:\s*(Strong|Average|Weak)/i);
    const rating = ratingMatch ? ratingMatch[1] : 'Average';
    
    const answerMatch = responseText.match(/Answer:\s*([\s\S]*)/i);
    const answer = answerMatch ? answerMatch[1].trim() : responseText;
    
    return { rating, answer };
  } catch (error) {
    console.error('Claude API Error:', error);
    return generateFallbackAnswer(question, userProfile);
  }
}

// Fallback functions for when AI fails
function generateFallbackCoverLetter(userProfile, jobDescription) {
  const totalReach = calculateTotalReach(userProfile);
  
  return `Dear Hiring Manager,

With ${totalReach.toLocaleString()} followers across social media platforms, I bring a unique perspective on audience engagement and digital marketing to this role.

My experience in building authentic communities and creating compelling content directly translates to the skills needed for this position. I understand how to connect with audiences, analyze engagement metrics, and drive meaningful results.

I'm excited about the opportunity to bring my creator economy expertise to your team and contribute to your company's growth.

Best regards,
${userProfile.fullName || 'Your Name'}`;
}

function generateFallbackResumeAnalysis(resumeText) {
  // Simple keyword analysis
  const creatorKeywords = ['social media', 'content', 'engagement', 'followers', 'brand', 'marketing'];
  const keywordCount = creatorKeywords.filter(keyword => 
    resumeText.toLowerCase().includes(keyword)
  ).length;
  
  const score = Math.min(90, 60 + (keywordCount * 5));
  
  return {
    score,
    suggestions: `
    Your resume shows creator economy experience. To improve:
    
    • Add specific metrics (follower growth %, engagement rates)
    • Quantify business impact (revenue generated, leads created)
    • Include platform-specific achievements
    • Connect creator skills to business outcomes
    • Use ATS-friendly formatting with clear headers
    `
  };
}

function generateFallbackAnswer(question, userProfile) {
  return {
    rating: 'Average',
    answer: `I'm passionate about this opportunity because it aligns with my creator economy experience. My background in building audiences and creating engaging content has taught me valuable skills in communication, analytics, and strategic thinking that directly apply to this role. I'm excited to bring this unique perspective to your team.`
  };
}

function calculateTotalReach(userProfile) {
  const fields = [
    'instagramFollowers', 'youtubeSubscribers', 'tiktokFollowers',
    'twitterFollowers', 'linkedinConnections', 'twitchFollowers',
    'blueskyFollowers', 'onlyfansSubscribers'
  ];
  
  return fields.reduce((total, field) => {
    return total + (parseInt(userProfile[field]) || 0);
  }, 0);
}