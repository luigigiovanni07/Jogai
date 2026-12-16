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
- **Jogador**: entra com a conta Google (ou link mágico no e-mail), confirma presença, vê os times e a própria mensalidade.

As regras de acesso ficam no banco (RLS), não só na tela.

## Login com Google

O botão "Entrar com Google" usa o provedor Google do Supabase. Para ativar:

1. No Google Cloud Console, crie um "ID do cliente OAuth" do tipo Aplicativo da Web.
2. Em "URIs de redirecionamento autorizados", coloque `https://ystvclysdmbsaeoumtpl.supabase.co/auth/v1/callback`.
3. No Supabase, em Authentication > Sign In / Providers > Google, ative e cole o Client ID e o Client Secret.
4. Em Authentication > URL Configuration, coloque o endereço do site (por exemplo o da Vercel) em Site URL e em Redirect URLs.

O jogador só vê os dados da turma se o e-mail da conta Google estiver cadastrado pelo organizador.
