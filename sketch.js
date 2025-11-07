let video;
let poseNet;
let poses = [];

// Mode state
let currentMode = null;
let voiceFeedbackEnabled = false;

// Posture Analysis Constants
const POSTURE_THRESHOLDS = {
  shoulderTilt: 10,
  hipTilt: 10,
  spineAngle: 15,
  neckTilt: 20,
  kneeAlignment: 15
};

// Exercise Configuration
const EXERCISES = {
  chest: {
    name: "Push-ups",
    targetTime: 40,
    keyPoints: ['leftShoulder', 'rightShoulder', 'leftElbow', 'rightElbow', 'leftWrist', 'rightWrist'],
    properForm: {
      elbowAngle: { min: 85, max: 100 },
      shoulderAlignment: { max: 15 }
    },
    instructions: [
      "Keep elbows at 90 degrees at the bottom",
      "Maintain straight back",
      "Keep core tight"
    ]
  },
  shoulders: {
    name: "Shoulder Press",
    targetTime: 35,
    keyPoints: ['leftShoulder', 'rightShoulder', 'leftElbow', 'rightElbow', 'leftWrist', 'rightWrist'],
    properForm: {
      elbowAngle: { min: 160, max: 180 },
      shoulderAlignment: { max: 10 }
    },
    instructions: [
      "Press directly overhead",
      "Keep core engaged",
      "Don't arch your back"
    ]
  },
  legs: {
    name: "Squats",
    targetTime: 45,
    keyPoints: ['leftHip', 'rightHip', 'leftKnee', 'rightKnee', 'leftAnkle', 'rightAnkle'],
    properForm: {
      kneeAngle: { min: 85, max: 95 },
      hipAngle: { min: 50, max: 100 }
    },
    instructions: [
      "Keep knees aligned with toes",
      "Lower to 90 degrees",
      "Keep chest up"
    ]
  },
  arms: {
    name: "Bicep Curls",
    targetTime: 35,
    keyPoints: ['leftShoulder', 'rightShoulder', 'leftElbow', 'rightElbow', 'leftWrist', 'rightWrist'],
    properForm: {
      elbowAngle: { min: 45, max: 165 },
      shoulderStability: { max: 10 }
    },
    instructions: [
      "Keep elbows close to body",
      "Full range of motion",
      "Control the movement"
    ]
  },
  back: {
    name: "Back Rows",
    targetTime: 40,
    keyPoints: ['leftShoulder', 'rightShoulder', 'leftElbow', 'rightElbow', 'leftWrist', 'rightWrist'],
    properForm: {
      backAngle: { min: 45, max: 60 },
      elbowAngle: { min: 85, max: 95 }
    },
    instructions: [
      "Pull elbows back",
      "Squeeze shoulder blades",
      "Keep back straight"
    ]
  }
};

// Exercise State
let exerciseOrder = ['chest', 'shoulders', 'legs', 'arms', 'back'];
let currentExerciseIndex = 0;
let currentSet = 1;
let currentRep = 0;
let setStartTime = 0;
let isExercising = false;

function setup() {
  createCanvas(640, 480);
  video = createCapture(VIDEO);
  video.size(width, height);
  poseNet = ml5.poseNet(video, modelLoaded);
  poseNet.on('pose', gotPoses);
  video.hide();
}

function modelLoaded() {
  console.log('PoseNet Model Loaded!');
}

function gotPoses(results) {
  poses = results;
}

function selectMode(mode) {
  currentMode = mode;
  document.getElementById('modeSelection').style.display = 'none';
  
  if (mode === 'exercise') {
    document.getElementById('exerciseInterface').style.display = 'block';
    document.getElementById('postureInterface').style.display = 'none';
    startExerciseMode();
  } else {
    document.getElementById('exerciseInterface').style.display = 'none';
    document.getElementById('postureInterface').style.display = 'block';
    startPostureMode();
  }
}

function startPostureMode() {
  // Reset posture analysis state
  document.getElementById('postureStatus').className = 'status-indicator';
  document.getElementById('postureStatusText').innerText = 'Analyzing...';
  document.getElementById('postureDetailed').innerHTML = 'Analyzing your posture...';
}

function analyzePosture(pose) {
  if (!pose) return null;

  let issues = [];

  // Shoulders
  const leftShoulder = pose.keypoints.find(kp => kp.part === 'leftShoulder');
  const rightShoulder = pose.keypoints.find(kp => kp.part === 'rightShoulder');
  if (leftShoulder && rightShoulder) {
    const shoulderTilt = Math.abs(leftShoulder.position.y - rightShoulder.position.y);
    if (shoulderTilt > POSTURE_THRESHOLDS.shoulderTilt) {
      issues.push({
        bodyPart: 'Shoulders',
        issue: 'Uneven shoulder alignment',
        cause: 'Muscle imbalance or habitual poor posture',
        solution: 'Try shoulder blade squeezes and stretching'
      });
    }
  }

  // Spine
  const midHip = pose.keypoints.find(kp => kp.part === 'leftHip');
  const nose = pose.keypoints.find(kp => kp.part === 'nose');
  if (midHip && leftShoulder && nose) {
    const spineAngle = calculateAngle(
      midHip.position,
      leftShoulder.position,
      { x: leftShoulder.position.x, y: leftShoulder.position.y - 100 }
    );
    if (Math.abs(90 - spineAngle) > POSTURE_THRESHOLDS.spineAngle) {
      issues.push({
        bodyPart: 'Spine',
        issue: 'Forward lean detected',
        cause: 'Prolonged sitting or screen use',
        solution: 'Stand tall, imagine being pulled up by a string'
      });
    }
  }

  // Hips
  const rightHip = pose.keypoints.find(kp => kp.part === 'rightHip');
  if (midHip && rightHip) {
    const hipTilt = Math.abs(midHip.position.y - rightHip.position.y);
    if (hipTilt > POSTURE_THRESHOLDS.hipTilt) {
      issues.push({
        bodyPart: 'Hips',
        issue: 'Uneven hip alignment',
        cause: 'Possible leg length discrepancy or pelvic tilt',
        solution: 'Try hip flexor stretches and glute activation'
      });
    }
  }

  // Neck
  if (nose && leftShoulder && rightShoulder) {
    const neckMid = (leftShoulder.position.x + rightShoulder.position.x) / 2;
    const neckTilt = Math.abs(nose.position.x - neckMid);
    if (neckTilt > POSTURE_THRESHOLDS.neckTilt) {
      issues.push({
        bodyPart: 'Neck',
        issue: 'Forward head posture',
        cause: 'Extended device use or poor desk setup',
        solution: 'Bring your chin back and elongate your neck'
      });
    }
  }

  // Knees
  const leftKnee = pose.keypoints.find(kp => kp.part === 'leftKnee');
  const rightKnee = pose.keypoints.find(kp => kp.part === 'rightKnee');
  if (leftKnee && rightKnee) {
    const kneeDiff = Math.abs(leftKnee.position.y - rightKnee.position.y);
    if (kneeDiff > POSTURE_THRESHOLDS.kneeAlignment) {
      issues.push({
        bodyPart: 'Knees',
        issue: 'Uneven knee height',
        cause: 'Possible weight shift or stance imbalance',
        solution: 'Distribute weight evenly on both feet'
      });
    }
  }

  // If no issues, return good posture
  if (issues.length === 0) {
    return {
      status: 'good',
      bodyPart: 'Full Body',
      issue: 'No major misalignments detected',
      cause: '—',
      solution: 'Great posture! Keep it up!'
    };
  }

  // Otherwise, return the first issue (or you can combine them)
  const first = issues[0];
  return {
    status: 'warning',
    bodyPart: first.bodyPart,
    issue: first.issue,
    cause: first.cause,
    solution: first.solution
  };
}
   

// Exercise Functions
function startExerciseMode() {
  currentExerciseIndex = 0;
  currentSet = 1;
  currentRep = 0;
  setStartTime = millis();
  updateExerciseDisplay();
}

function toggleExercise() {
  isExercising = !isExercising;
  const btn = document.querySelector('button[onclick="toggleExercise()"]');
  btn.innerText = isExercising ? 'Pause' : 'Start';
  if (isExercising) {
    setStartTime = millis();
  }
}

function nextExercise() {
  if (currentExerciseIndex < exerciseOrder.length - 1) {
    currentExerciseIndex++;
    resetExerciseState();
  }
}

function previousExercise() {
  if (currentExerciseIndex > 0) {
    currentExerciseIndex--;
    resetExerciseState();
  }
}

function resetExerciseState() {
  currentSet = 1;
  currentRep = 0;
  setStartTime = millis();
  isExercising = false;
  const btn = document.querySelector('button[onclick="toggleExercise()"]');
  btn.innerText = 'Start';
  updateExerciseDisplay();
}

function updateExerciseDisplay() {
  const exercise = EXERCISES[exerciseOrder[currentExerciseIndex]];
  document.getElementById('exerciseName').innerText = exercise.name;
  document.getElementById('currentSet').innerText = currentSet;
  document.getElementById('targetTime').innerText = exercise.targetTime;
  document.getElementById('currentRep').innerText = currentRep;
}

function provideFeedback(message, isVoice = false) {
  if (currentMode === 'exercise') {
    document.getElementById('exerciseFeedback').innerHTML = message;
  } else {
    document.getElementById('postureDetailed').innerHTML = message;
  }
  
  if (isVoice && voiceFeedbackEnabled && window.responsiveVoice) {
    window.responsiveVoice.speak(message);
  }
}

function toggleVoiceFeedback() {
  voiceFeedbackEnabled = !voiceFeedbackEnabled;
}

function backToMenu() {
  currentMode = null;
  document.getElementById('modeSelection').style.display = 'flex';
  document.getElementById('exerciseInterface').style.display = 'none';
  document.getElementById('postureInterface').style.display = 'none';
}

function draw() {
  image(video, 0, 0, width, height);
  drawKeypoints();
  drawSkeleton();

  if (poses.length > 0) {
    if (currentMode === 'posture') {
      const postureFeedback = analyzePosture(poses[0].pose);
      if (postureFeedback) {
        updatePostureFeedback(postureFeedback);
      }
    } else if (currentMode === 'exercise' && isExercising) {
      analyzeExerciseForm(poses[0].pose);
      updateTimer();
    }
  }
}

function updatePostureFeedback(feedback) {
  const statusIndicator = document.getElementById('postureStatus');
  statusIndicator.className = 'status-indicator status-' + feedback.status;
  
  document.getElementById('postureStatusText').innerText = 
    feedback.status === 'good' ? 'Good Posture' : 'Needs Correction';
  document.getElementById('postureBodyPart').innerText = feedback.bodyPart;
  document.getElementById('postureIssue').innerText = feedback.issue;
  document.getElementById('postureSolution').innerText = feedback.solution;

  const detailedFeedback = `
    <strong>Analysis Results:</strong><br>
    Body Part: ${feedback.bodyPart}<br>
    Issue: ${feedback.issue}<br>
    Possible Cause: ${feedback.cause}<br>
    Solution: ${feedback.solution}
  `;
  document.getElementById('postureDetailed').innerHTML = detailedFeedback;
}

// Helper functions for drawing
function drawKeypoints() {
  for (let i = 0; i < poses.length; i++) {
    let pose = poses[i].pose;
    for (let j = 0; j < pose.keypoints.length; j++) {
      let keypoint = pose.keypoints[j];
      if (keypoint.score > 0.2) {
        fill(0, 255, 0);
        noStroke();
        ellipse(keypoint.position.x, keypoint.position.y, 10, 10);
      }
    }
  }
}

function drawSkeleton() {
  for (let i = 0; i < poses.length; i++) {
    let skeleton = poses[i].skeleton;
    for (let j = 0; j < skeleton.length; j++) {
      let partA = skeleton[j][0];
      let partB = skeleton[j][1];
      stroke(0, 255, 0);
      line(partA.position.x, partA.position.y, partB.position.x, partB.position.y);
    }
  }
}

function calculateAngle(pointA, pointB, pointC) {
  const angleRadians = Math.atan2(pointC.y - pointB.y, pointC.x - pointB.x) -
                      Math.atan2(pointA.y - pointB.y, pointA.x - pointB.x);
  let angleDegrees = angleRadians * 180 / Math.PI;
  if (angleDegrees < 0) {
    angleDegrees += 360;
  }
  return angleDegrees;
}

// Exercise form analysis functions
function analyzeExerciseForm(pose) {
  if (!pose || !isExercising) return;

  const exerciseKey = exerciseOrder[currentExerciseIndex];
  const exercise = EXERCISES[exerciseKey];
  let feedback = '';
  let isGoodForm = true;

  switch (exerciseKey) {
    case 'chest':
      ({isGoodForm, feedback} = analyzeChestForm(pose, exercise));
      break;
    case 'shoulders':
      ({isGoodForm, feedback} = analyzeShouldersForm(pose, exercise));
      break;
    case 'legs':
      ({isGoodForm, feedback} = analyzeLegsForm(pose, exercise));
      break;
    case 'arms':
      ({isGoodForm, feedback} = analyzeArmsForm(pose, exercise));
      break;
    case 'back':
      ({isGoodForm, feedback} = analyzeBackForm(pose, exercise));
      break;
  }

  // Update form status
  const statusIndicator = document.getElementById('formStatus');
  statusIndicator.className = 'status-indicator status-' + (isGoodForm ? 'good' : 'warning');
  document.getElementById('formStatusText').innerText = isGoodForm ? 'Good Form' : 'Needs Correction';

  provideFeedback(feedback, true);
}

// Individual exercise analysis functions
function analyzeChestForm(pose, exercise) {
  const leftShoulder = pose.keypoints.find(kp => kp.part === 'leftShoulder');
  const leftElbow = pose.keypoints.find(kp => kp.part === 'leftElbow');
  const leftWrist = pose.keypoints.find(kp => kp.part === 'leftWrist');
  
  if (leftShoulder && leftElbow && leftWrist) {
    const elbowAngle = calculateAngle(
      leftShoulder.position,
      leftElbow.position,
      leftWrist.position
    );

    if (elbowAngle < exercise.properForm.elbowAngle.min) {
      return {
        isGoodForm: false,
        feedback: "Going too low - keep elbows at 90 degrees to protect your shoulders"
      };
    } else if (elbowAngle > exercise.properForm.elbowAngle.max) {
      return {
        isGoodForm: false,
        feedback: "Not going low enough - lower your chest while maintaining form"
      };
    }
    
    return {
      isGoodForm: true,
      feedback: "Perfect push-up form! Keep it up!"
    };
  }
  
  return {
    isGoodForm: false,
    feedback: "Position yourself for push-ups"
  };
}

// Similar implementations for other exercises...
function analyzeShouldersForm(pose, exercise) {
  // Implementation for shoulder press
  return analyzeGenericForm(pose, exercise, 'shoulder press');
}

function analyzeLegsForm(pose, exercise) {
  // Implementation for squats
  return analyzeGenericForm(pose, exercise, 'squat');
}

function analyzeArmsForm(pose, exercise) {
  // Implementation for bicep curls
  return analyzeGenericForm(pose, exercise, 'bicep curl');
}

function analyzeBackForm(pose, exercise) {
  // Implementation for back rows
  return analyzeGenericForm(pose, exercise, 'back row');
}

function analyzeGenericForm(pose, exercise, exerciseName) {
  return {
    isGoodForm: true,
    feedback: `Analyzing ${exerciseName} form...`
  };
}

function updateTimer() {
  const elapsed = Math.floor((millis() - setStartTime) / 1000);
  const minutes = Math.floor(elapsed / 60);
  const seconds = elapsed % 60;
  document.getElementById('timer').innerText = 
    `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;

  const exercise = EXERCISES[exerciseOrder[currentExerciseIndex]];
  if (elapsed >= exercise.targetTime) {
    checkSetCompletion(elapsed);
  }
}

function checkSetCompletion(elapsed) {
  const exercise = EXERCISES[exerciseOrder[currentExerciseIndex]];
  const performance = elapsed <= exercise.targetTime * 1.2 ? 'good' : 'needsImprovement';
  
  if (performance === 'good') {
    provideFeedback("Great job! You maintained good pace and form!", true);
  } else {
    provideFeedback(
      "Taking longer than ideal. This might indicate:<br>" +
      "- Low stamina or muscle fatigue<br>" +
      "- Need for better conditioning<br>" +
      "Try to take shorter rest between reps.",
      true
    );
  }

  completeSet();
}

function completeSet() {
  currentSet++;
  if (currentSet > 15) {
    if (currentExerciseIndex < exerciseOrder.length - 1) {
      currentExerciseIndex++;
      currentSet = 1;
    } else {
      completeWorkout();
    }
  }
  setStartTime = millis();
  updateExerciseDisplay();
}

function completeWorkout() {
  isExercising = false;
  provideFeedback("Congratulations! You've completed your workout!", true);
  setTimeout(() => {
    backToMenu();
  }, 3000);
}