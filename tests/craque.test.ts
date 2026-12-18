import { test } from 'node:test'
import assert from 'node:assert/strict'
import { craquesPorJogo, rankingCraques, votacaoAberta, votacaoEncerrada } from '../src/lib/craque.ts'

const jogo = { data_hora: '2027-01-14T22:00:00Z', times_publicados: true }
const t = (iso: string) => new Date(iso).getTime()

test('votação abre quando o jogo começa e fecha 48 horas depois', () => {
  assert.equal(votacaoAberta(jogo, t('2027-01-14T21:59:00Z')), false)
  assert.equal(votacaoAberta(jogo, t('2027-01-14T22:00:00Z')), true)
  assert.equal(votacaoAberta(jogo, t('2027-01-16T22:00:00Z')), true)
  assert.equal(votacaoAberta(jogo, t('2027-01-16T22:01:00Z')), false)
  assert.equal(votacaoEncerrada(jogo, t('2027-01-16T22:01:00Z')), true)
  assert.equal(votacaoEncerrada(jogo, t('2027-01-15T10:00:00Z')), false)
})

test('sem times publicados não há votação', () => {
  assert.equal(votacaoAberta({ ...jogo, times_publicados: false }, t('2027-01-15T00:00:00Z')), false)
})

test('craque é o mais votado e empate dá dois craques', () => {
  const c = craquesPorJogo([
    { jogo_id: 'j1', jogador_id: 'ana', votos: 3 },
    { jogo_id: 'j1', jogador_id: 'beto', votos: 1 },
    { jogo_id: 'j2', jogador_id: 'caio', votos: 2 },
    { jogo_id: 'j2', jogador_id: 'ana', votos: 2 },
  ])
  assert.deepEqual(c.get('j1'), { jogadores: ['ana'], votos: 3 })
  assert.deepEqual(c.get('j2'), { jogadores: ['ana', 'caio'], votos: 2 })
})

test('ranking conta vezes como craque e desempata pelos votos', () => {
  const r = rankingCraques([
    { jogo_id: 'j1', jogador_id: 'ana', votos: 3 },
    { jogo_id: 'j1', jogador_id: 'beto', votos: 1 },
    { jogo_id: 'j2', jogador_id: 'caio', votos: 4 },
    { jogo_id: 'j3', jogador_id: 'ana', votos: 1 },
    { jogo_id: 'j3', jogador_id: 'caio', votos: 1 },
  ])
  assert.deepEqual(r.map((l) => [l.jogador_id, l.vezes, l.votos]), [['caio', 2, 5], ['ana', 2, 4]])
})
