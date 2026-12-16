# Jogai

O app do futebol entre amigos.

Site para organizar o futebol semanal: jogadores, presença, sorteio de times e mensalidade.

- Front-end: React + Vite (TypeScript)
- Banco e login: Supabase (projeto `futebol-amigos`, região São Paulo)
- Hospedagem: Vercel

## Rodar localmente

```bash
cp .env.example .env.local
npm install
npm run dev
```

## Papéis

- **Organizador**: cadastra jogadores (pelo e-mail), cria jogos, sorteia times, lança mensalidades.
- **Jogador**: entra com link mágico no e-mail, confirma presença, vê os times e a própria mensalidade.

As regras de acesso ficam no banco (RLS), não só na tela.
