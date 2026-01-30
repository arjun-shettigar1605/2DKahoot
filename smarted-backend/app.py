from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import socketio
import asyncio
import os
import json
import random
from google import genai
from dotenv import load_dotenv

load_dotenv()
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

# Configure with the new API
client = genai.Client(api_key=GEMINI_API_KEY)

# 1. Initialize FastAPI and Socket.io
app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

sio = socketio.AsyncServer(async_mode='asgi', cors_allowed_origins="*")
socket_app = socketio.ASGIApp(sio, app)

# State Management
rooms = {}

# --- HELPER FUNCTIONS ---

def shuffle_options(question_data):
    """
    Shuffles the options array and updates the correct index accordingly.
    Returns the shuffled question data.
    """
    options = question_data["options"].copy()
    correct_index = question_data["correct"]
    correct_answer = options[correct_index]
    
    # Shuffle the options
    random.shuffle(options)
    
    # Find the new index of the correct answer
    new_correct_index = options.index(correct_answer)
    
    return {
        "q": question_data["q"],
        "options": options,
        "correct": new_correct_index
    }

async def send_next_question(room, index):
    if room not in rooms: 
        return
    
    questions = rooms[room].get("questions", [])
    
    if index < len(questions):
        q_data = questions[index]
        print(f"Sending question {index + 1} to room {room}: {q_data['q']}")
        
        # Shuffle options before sending
        shuffled_q = shuffle_options(q_data)
        
        # Create currentQuestion object
        current_question = {
            "question": shuffled_q["q"],
            "options": shuffled_q["options"],
            "timer": 15,
            "currentIndex": index,
            "totalQuestions": len(questions)
        }
        
        # Store shuffled version in room state
        rooms[room]["currentQuestion"] = current_question
        rooms[room]["_correctAnswer"] = shuffled_q["correct"]
        rooms[room]["answered_players"] = set()
        rooms[room]["status"] = "IN_GAME"
        
        print(f"Options after shuffle: {shuffled_q['options']}")
        print(f"Correct answer index: {shuffled_q['correct']}")
        
        # Send state update
        await sio.emit('state_update', {
            "roomID": rooms[room]["roomID"],
            "status": rooms[room]["status"],
            "players": rooms[room]["players"],
            "currentQuestion": current_question
        }, room=room)
        
        # Wait for timer
        await asyncio.sleep(15)
        
        # Time's up - show results
        rooms[room]["status"] = "SHOWING_RESULTS"
        
        for p in rooms[room]["players"]: 
            p["isReady"] = False
            
        await sio.emit('state_update', {
            "roomID": rooms[room]["roomID"],
            "status": rooms[room]["status"],
            "players": rooms[room]["players"],
            "currentQuestion": current_question
        }, room=room)
        
    else:
        # No more questions
        rooms[room]["status"] = "RESULTS"
        await sio.emit('state_update', {
            "roomID": rooms[room]["roomID"],
            "status": rooms[room]["status"],
            "players": rooms[room]["players"]
        }, room=room)

async def broadcast_lobby_stats():
    """Calculates active players in each room and broadcasts to all clients."""
    stats = {}
    for subject, data in rooms.items():
        stats[subject] = len(data['players'])
    await sio.emit('lobby_update', stats)

async def generate_ai_questions_gemini(subject):
    """Generates 5 questions using Gemini API."""
    try:
        prompt = f"""Generate 5 multiple-choice quiz questions for the subject: {subject}.
Difficulty: High School / Undergraduate level.
Each question should have 4 distinct, educational options.
Return ONLY valid JSON with NO markdown formatting, NO code blocks, NO backticks.

Format:
[
    {{"q": "Question text here", "options": ["Option A", "Option B", "Option C", "Option D"], "correct": 0}},
    {{"q": "Another question", "options": ["Answer 1", "Answer 2", "Answer 3", "Answer 4"], "correct": 1}}
]

Rules:
- 'correct' field is the index (0-3) of the correct answer
- Place correct answers at different positions across questions
- Make options realistic and educational
- Return pure JSON only, no extra text
"""
        
        print(f"Generating questions for subject: {subject}")
        
        # Try with the updated model name
        try:
            response = client.models.generate_content(
                model="gemini-2.0-flash-exp",
                contents=prompt
            )
        except Exception as model_error:
            print(f"Error with gemini-2.0-flash-exp, trying gemini-1.5-flash: {model_error}")
            response = client.models.generate_content(
                model="gemini-1.5-flash",
                contents=prompt
            )
        
        text_response = response.text.strip()
        print(f"Raw Gemini response (first 300 chars): {text_response[:300]}")
        
        # Clean up response
        if text_response.startswith('```json'):
            text_response = text_response[7:]
        elif text_response.startswith('```'):
            text_response = text_response[3:]
        if text_response.endswith('```'):
            text_response = text_response[:-3]
        text_response = text_response.strip()
        
        # Replace single quotes with double quotes for JSON
        text_response = text_response.replace("'", '"')
        
        try:
            questions = json.loads(text_response)
        except json.JSONDecodeError as e:
            print(f"JSON parsing error: {e}")
            print(f"Problematic text: {text_response}")
            raise
        
        # Validate questions
        validated_questions = []
        for i, q in enumerate(questions[:5]):
            # Ensure 4 options
            if len(q["options"]) != 4:
                options = q["options"][:4]
                while len(options) < 4:
                    options.append(f"Option {len(options) + 1}")
                q["options"] = options
            
            # Ensure valid correct index
            if "correct" not in q or q["correct"] < 0 or q["correct"] > 3:
                q["correct"] = i % 4
            
            validated_questions.append({
                "q": q["q"],
                "options": q["options"],
                "correct": q["correct"]
            })
            print(f"✓ Question {i+1}: '{q['q'][:50]}...' - Correct at index {q['correct']}")
        
        print(f"✓ Successfully generated {len(validated_questions)} questions for {subject}")
        return validated_questions
        
    except Exception as e:
        print(f"❌ AI Generation failed: {e}. Using fallback questions.")
        
        # Enhanced fallback questions with subject-specific content
        subject_content = {
            "Biology": [
                {"q": "What is the powerhouse of the cell?", "opts": ["Mitochondria", "Nucleus", "Ribosome", "Golgi apparatus"], "c": 0},
                {"q": "Which process do plants use to make food?", "opts": ["Respiration", "Photosynthesis", "Digestion", "Absorption"], "c": 1},
                {"q": "What is the basic unit of life?", "opts": ["Tissue", "Organ", "Cell", "System"], "c": 2},
                {"q": "Which molecule carries genetic information?", "opts": ["Protein", "Lipid", "Carbohydrate", "DNA"], "c": 3},
                {"q": "What organelle is responsible for protein synthesis?", "opts": ["Ribosome", "Lysosome", "Peroxisome", "Vacuole"], "c": 0}
            ],
            "Chemistry": [
                {"q": "What is the chemical symbol for water?", "opts": ["H2O", "CO2", "O2", "NaCl"], "c": 0},
                {"q": "What is the pH of a neutral solution?", "opts": ["5", "7", "9", "11"], "c": 1},
                {"q": "Which element has the atomic number 1?", "opts": ["Helium", "Oxygen", "Hydrogen", "Carbon"], "c": 2},
                {"q": "What type of bond shares electrons?", "opts": ["Ionic", "Metallic", "Hydrogen", "Covalent"], "c": 3},
                {"q": "What is the most abundant gas in Earth's atmosphere?", "opts": ["Nitrogen", "Oxygen", "Carbon dioxide", "Argon"], "c": 0}
            ],
            "Math": [
                {"q": "What is the value of π (pi) to two decimal places?", "opts": ["3.14", "2.71", "1.41", "4.13"], "c": 0},
                {"q": "What is the sum of angles in a triangle?", "opts": ["90°", "180°", "270°", "360°"], "c": 1},
                {"q": "What is the square root of 144?", "opts": ["10", "11", "12", "13"], "c": 2},
                {"q": "In algebra, what does 'x' typically represent?", "opts": ["A constant", "An operator", "A function", "A variable"], "c": 3},
                {"q": "What is 25% of 200?", "opts": ["50", "75", "100", "150"], "c": 0}
            ]
        }
        
        # Get subject-specific questions or generic ones
        if subject in subject_content:
            base_questions = subject_content[subject]
        else:
            base_questions = [
                {"q": f"What is a fundamental concept in {subject}?", "opts": [f"Core concept A", f"Unrelated topic", f"Different subject", f"Another field"], "c": 0},
                {"q": f"Which principle is important in {subject}?", "opts": [f"Wrong principle", f"Key principle B", f"Irrelevant idea", f"Off-topic"], "c": 1},
                {"q": f"What technique is used in {subject}?", "opts": [f"Incorrect method", f"Wrong approach", f"Standard technique C", f"Unrelated process"], "c": 2},
                {"q": f"Which theory is relevant to {subject}?", "opts": [f"Outdated theory", f"Wrong theory", f"Incorrect model", f"Important theory D"], "c": 3},
                {"q": f"What is a key application of {subject}?", "opts": [f"Main application E", f"Unrelated use", f"Wrong application", f"Different field"], "c": 0}
            ]
        
        fallback_questions = []
        for item in base_questions:
            fallback_questions.append({
                "q": item["q"],
                "options": item["opts"],
                "correct": item["c"]
            })
            print(f"Fallback Question: '{item['q']}' - Correct at index {item['c']}")
        
        return fallback_questions

# --- SOCKET EVENTS ---

@sio.event
async def connect(sid, environ):
    print(f"Client connected: {sid}")
    await broadcast_lobby_stats()

@sio.event
async def disconnect(sid):
    print(f"Client disconnected: {sid}")
    
    for room_name, room_data in rooms.items():
        original_count = len(room_data['players'])
        room_data['players'] = [p for p in room_data['players'] if p['id'] != sid]
        
        if len(room_data['players']) < original_count:
            print(f"Removed player {sid} from room {room_name}")
            
            if len(room_data['players']) == 0:
                print(f"Room {room_name} is empty, removing...")
                del rooms[room_name]
            else:
                await sio.emit('state_update', {
                    "roomID": rooms[room_name]["roomID"],
                    "status": rooms[room_name]["status"],
                    "players": rooms[room_name]["players"],
                    "currentQuestion": rooms[room_name].get("currentQuestion")
                }, room=room_name)
            
            await broadcast_lobby_stats()
            break
        
@sio.event
async def join_room(sid, data):
    room = data['subject']
    username = data['username']
    
    print(f"Player {username} attempting to join room {room}")
    
    await sio.enter_room(sid, room)
    print(f"Socket {sid} joined room {room}")

    if room not in rooms:
        rooms[room] = {
            "roomID": room,
            "status": "LOBBY", 
            "players": [], 
            "questions": [],
            "answered_players": set(),
            "currentQuestion": None,
            "_correctAnswer": None
        }
        print(f"Created new room: {room}")

    existing_player = next((p for p in rooms[room]["players"] if p["id"] == sid), None)
    
    if existing_player:
        print(f"Player {username} already in room {room}, updating username")
        existing_player["username"] = username
    else:
        new_player = {
            "id": sid,
            "username": username,
            "isReady": False,
            "score": 0
        }
        rooms[room]["players"].append(new_player)
        print(f"Added new player {username} to room {room}. Total players: {len(rooms[room]['players'])}")

    # Prepare state update
    state_to_send = {
        "roomID": rooms[room]["roomID"],
        "status": rooms[room]["status"],
        "players": rooms[room]["players"],
        "currentQuestion": rooms[room].get("currentQuestion")
    }
    
    print(f"📤 Sending state_update to room {room}:")
    print(f"   - Status: {state_to_send['status']}")
    print(f"   - Players: {[p['username'] for p in state_to_send['players']]}")
    print(f"   - Player count: {len(state_to_send['players'])}")
    
    await sio.emit('state_update', state_to_send, room=room)

    await broadcast_lobby_stats()

@sio.event
async def toggle_ready(sid, data):
    room = data['subject']
    if room not in rooms: 
        return

    for p in rooms[room]['players']:
        if p['id'] == sid:
            p['isReady'] = not p['isReady']
            print(f"Player {p['username']} ready: {p['isReady']}")
    
    player_list = rooms[room]['players']
    
    if all(p['isReady'] for p in player_list) and len(player_list) >= 1:
        
        if rooms[room]["status"] == "LOBBY":
            rooms[room]["status"] = "STARTING"
            
            await sio.emit('state_update', {
                "roomID": rooms[room]["roomID"],
                "status": rooms[room]["status"],
                "players": rooms[room]["players"],
                "currentQuestion": rooms[room].get("currentQuestion")
            }, room=room)

            print(f"🎮 Starting game in room {room}, generating questions...")
            
            # Generate AI Questions
            rooms[room]["questions"] = await generate_ai_questions_gemini(room)
            print(f"✓ Generated {len(rooms[room]['questions'])} questions for {room}")
            
            if rooms[room]["questions"]:
                first_q = rooms[room]["questions"][0]
                print(f"First question preview: {first_q['q'][:50]}...")
                print(f"Options: {first_q['options']}")
                print(f"Correct index: {first_q['correct']}")
            
            await asyncio.sleep(3)
            asyncio.create_task(send_next_question(room, 0))

        elif rooms[room]["status"] == "SHOWING_RESULTS":
            rooms[room]["status"] = "STARTING"
            await sio.emit('state_update', {
                "roomID": rooms[room]["roomID"],
                "status": rooms[room]["status"],
                "players": rooms[room]["players"],
                "currentQuestion": rooms[room].get("currentQuestion")
            }, room=room)
            
            await asyncio.sleep(3)
            current_idx = rooms[room]["currentQuestion"]["currentIndex"]
            asyncio.create_task(send_next_question(room, current_idx + 1))
            
    else:
        await sio.emit('state_update', {
            "roomID": rooms[room]["roomID"],
            "status": rooms[room]["status"],
            "players": rooms[room]["players"],
            "currentQuestion": rooms[room].get("currentQuestion")
        }, room=room)


@sio.event
async def submit_answer(sid, data):
    room = data['subject']
    if room not in rooms: 
        return
    
    ans_idx = data['answerIndex']
    
    if "currentQuestion" not in rooms[room] or rooms[room]["currentQuestion"] is None:
        print(f"No current question in room {room}")
        return
    
    if sid in rooms[room].get("answered_players", set()):
        print(f"Player {sid} already answered this question")
        return
    
    correct_idx = rooms[room].get("_correctAnswer")
    if correct_idx is None:
        print(f"No correct answer stored for room {room}")
        return
    
    rooms[room]["answered_players"].add(sid)
    
    is_correct = False
    player_username = ""
    
    for p in rooms[room]["players"]:
        if p["id"] == sid:
            if ans_idx == correct_idx:
                p["score"] += 100
                is_correct = True
                print(f"✓ Player {p['username']} answered correctly! +100 points. Total: {p['score']}")
            else:
                print(f"✗ Player {p['username']} answered incorrectly. Score: {p['score']}")
            player_username = p["username"]
            break
    
    # Send immediate feedback to the specific player
    await sio.emit('answer_feedback', {
        "isCorrect": is_correct,
        "correctAnswerIndex": correct_idx,
        "selectedAnswerIndex": ans_idx,
        "points": 100 if is_correct else 0
    }, to=sid)  # Send only to this player
    
    # Also update the room with new scores
    await sio.emit('state_update', {
        "roomID": rooms[room]["roomID"],
        "status": rooms[room]["status"],
        "players": rooms[room]["players"],
        "currentQuestion": rooms[room].get("currentQuestion")
    }, room=room)
    
@app.get("/test-questions/{subject}")
async def test_questions(subject: str):
    """Test endpoint to verify question generation"""
    questions = await generate_ai_questions_gemini(subject)
    return {
        "subject": subject,
        "questions": questions,
        "count": len(questions)
    }

@app.get("/")
async def root():
    return {"status": "Quiz Backend Running", "rooms": len(rooms)}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app:socket_app", host="0.0.0.0", port=5000, reload=True)