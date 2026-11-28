import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { useAppStore } from '@/store/appStore'
import { PlayersPage } from './PlayersPage'

describe('PlayersPage', () => {
  beforeEach(() => useAppStore.getState().resetAll())

  it('adds a player with the only-woman preference', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <PlayersPage />
      </MemoryRouter>,
    )
    await user.click(screen.getByRole('button', { name: 'Add player' }))
    await user.type(screen.getByLabelText('Name'), 'Sam Smith')
    await user.selectOptions(screen.getByLabelText('Gender'), 'female')
    await user.click(screen.getByLabelText(/only woman/i))
    await user.click(screen.getByRole('button', { name: 'Add player' }))

    const [player] = useAppStore.getState().players
    expect(player).toMatchObject({
      name: 'Sam Smith',
      gender: 'female',
      comfortableAsOnlyWoman: true,
    })
    expect(screen.getByRole('link', { name: 'Sam Smith' })).toBeInTheDocument()
  })
})
