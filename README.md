# MathArena

A real-time math quiz system with AI-generated questions and live voting results via WebSocket.

## Features

- **AI-Generated Math Questions**: Questions created by OpenAI GPT-4o-mini with LaTeX support
- **Multiple Choice Answers**: 4 possible answers (A, B, C, D)
- **Real-time Voting**: Votes are counted instantly
- **Live Results**: All clients see updated results in real-time
- **Modern Interface**: Responsive design with dark theme
- **WebSocket Connection**: Bidirectional communication between client and server

## Technologies

- **Backend**: Bun + TypeScript + WebSocket + OpenAI API
- **Frontend**: React + TypeScript + Vite + KaTeX (LaTeX rendering)
- **Communication**: WebSocket for real-time updates

## Installation

### Prerequisites
- [Bun](https://bun.sh/) installed on your system
- OpenAI API key

### Setup

1. **Clone and install dependencies**:
```bash
# Backend
cd backend
bun install

# Frontend
cd ../frontend
bun install
```

2. **Configure OpenAI API**:
```bash
# Copy the example environment file
cd backend
cp env.example .env

# Edit .env and add your OpenAI API key
OPENAI_API_KEY=your_openai_api_key_here
```

## Usage

### Start the servers

```bash
# Terminal 1 - Backend (port 3001)
cd backend
bun run dev

# Terminal 2 - Frontend (port 5173)
cd frontend
bun run dev
```

### Using the application

1. **Open your browser** to `http://localhost:5173`
2. **Vote** by clicking on one of the 4 answer choices (A, B, C, D)
3. **Generate new questions** by clicking the "New Question" button
4. **Watch results** update in real-time as people vote

## 🌐 Utilisation

1. **Démarrez le serveur backend** sur le port 3001
2. **Démarrez le serveur frontend** sur le port 5173
3. **Ouvrez votre navigateur** sur `http://localhost:5173`
4. **Votez** en cliquant sur une des 4 réponses
5. **Observez** les résultats se mettre à jour en temps réel

## 📱 Interface

- **Question** : Affichée en haut avec 4 boutons de réponse (A, B, C, D)
- **Statut de connexion** : Indicateur vert/rouge dans le header
- **Résultats en temps réel** : Graphiques en barres avec pourcentages
- **Design responsive** : S'adapte aux écrans mobiles et desktop

## 🔧 Configuration

### Modifier la question

Éditez le fichier `backend/index.ts` :

```typescript
const currentQuestion: Question = {
  id: "1",
  text: "Votre nouvelle question ici ?",
  answers: ["Réponse A", "Réponse B", "Réponse C", "Réponse D"]
};
```

### Changer le port

- **Backend** : Modifiez `port: 3001` dans `backend/index.ts`
- **Frontend** : Modifiez l'URL WebSocket dans `frontend/src/App.tsx`

## 🏗️ Architecture

```
┌─────────────────┐    WebSocket    ┌─────────────────┐
│   Frontend      │ ◄─────────────► │   Backend       │
│   (React)       │                 │   (Bun)         │
│   Port 5173     │                 │   Port 3001     │
└─────────────────┘                 └─────────────────┘
```

## 📊 Types de messages

### Client → Serveur
```typescript
{
  type: "vote",
  questionId: string,
  answerId: number, // 0-3
  userId: string
}
```

### Serveur → Client
```typescript
// Question
{
  type: "question",
  data: Question
}

// Résultats
{
  type: "results",
  data: VoteResults
}
```

## 🎯 Exemple d'utilisation

1. **Question par défaut** : "Quelle est votre couleur préférée ?"
2. **Réponses** : Rouge, Bleu, Vert, Jaune
3. **Vote** : Cliquez sur une couleur
4. **Résultats** : Voir les pourcentages se mettre à jour instantanément

## 🔍 Débogage

- **Console du navigateur** : Logs de connexion WebSocket
- **Terminal backend** : Logs des votes reçus
- **Statut de connexion** : Indicateur visuel dans l'interface

## 📝 Notes

- Les votes sont stockés en mémoire (perdus au redémarrage)
- Un utilisateur peut changer son vote
- Les résultats sont diffusés à tous les clients connectés
- Interface responsive pour mobile et desktop
