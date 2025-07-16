# Technology Stack Explanation

## Complete Data Flow Example: User Answers a Question

### 1. **User Action**
```typescript
// User clicks "Submit Answer" button
const submitAnswer = async (answer: string) => {
  const response = await fetch('/api/questions/answer', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ 
      questionId: 'question123', 
      submittedAnswer: answer 
    })
  })
  const result = await response.json()
  return result
}
```

### 2. **Backend Processing**
```typescript
// /api/questions/answer/route.ts
export async function POST(request: Request) {
  // 1. Check authentication
  const session = await getSession()
  if (!session?.user) return unauthorized()
  
  // 2. Get request data
  const { questionId, submittedAnswer } = await request.json()
  
  // 3. Find user in database
  const user = await prisma.user.findUnique({
    where: { auth0Sub: session.user.sub }
  })
  
  // 4. Get the question
  const question = await prisma.question.findUnique({
    where: { id: questionId }
  })
  
  // 5. Check if answer is correct
  const isCorrect = submittedAnswer.toLowerCase() === question.answer.toLowerCase()
  
  // 6. Save attempt to database
  const attempt = await prisma.answerAttempt.create({
    data: {
      userId: user.id,
      questionId: questionId,
      submittedAnswer: submittedAnswer,
      isCorrect: isCorrect
    }
  })
  
  // 7. Return result
  return NextResponse.json({ 
    correct: isCorrect,
    correctAnswer: question.answer,
    attemptId: attempt.id
  })
}
```

### 3. **Database Changes**
```sql
-- New record gets inserted
INSERT INTO answer_attempts (
  id, user_id, question_id, submitted_answer, is_correct, attempted_at
) VALUES (
  'attempt456', 'user123', 'question123', 'H2O', true, NOW()
)
```

### 4. **Frontend Updates**
```typescript
// Frontend receives response and updates UI
const handleSubmit = async (answer: string) => {
  const result = await submitAnswer(answer)
  
  if (result.correct) {
    showSuccessMessage("Correct! 🎉")
    updateScore(+1)
  } else {
    showErrorMessage(`Wrong. Correct answer: ${result.correctAnswer}`)
  }
  
  loadNextQuestion()
}
```

## Key Technologies Working Together:

### **Auth0** (Authentication)
- **What**: Handles user login/logout
- **Why**: So you don't store passwords
- **How**: JWT tokens prove user identity

### **Prisma** (Database ORM)
- **What**: Converts TypeScript to SQL
- **Why**: Type-safe database queries
- **How**: Models define database structure

### **Next.js** (Full-stack Framework)
- **What**: React + API routes in one app
- **Why**: Frontend and backend in same codebase
- **How**: File-based routing system

### **PostgreSQL** (Database)
- **What**: Stores all your data
- **Why**: Reliable, scalable, feature-rich
- **How**: Tables with relationships

### **TypeScript** (Programming Language)
- **What**: JavaScript with type checking
- **Why**: Catches errors before runtime
- **How**: Interfaces define data shapes

## Data Flow Summary:
1. **User interacts** → Frontend React component
2. **Frontend calls** → API route (`/api/...`)
3. **Backend validates** → Auth0 session
4. **Backend queries** → PostgreSQL via Prisma
5. **Backend responds** → JSON data
6. **Frontend updates** → UI with new data

This creates a **secure, type-safe, scalable** web application!