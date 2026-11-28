import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import { useAppStore } from '@/store/appStore'
import { router } from './router'

/**
 * The organiser's whole weekly flow through the real UI (all routes, lazy pages,
 * store and generator): load the sample squad, plan a week, tick availability,
 * generate, confirm, record a result, and see it in History.
 */
describe('weekly flow', () => {
  it('goes from an empty app to a recorded result', async () => {
    useAppStore.getState().resetAll()
    const user = userEvent.setup()
    render(<RouterProvider router={router} />)

    // Settings → load sample data
    await act(() => router.navigate('/settings'))
    await user.click(await screen.findByRole('button', { name: 'Load sample data' }))
    expect(useAppStore.getState().players).toHaveLength(29)

    // Weeks → create a week (lands on its Availability tab)
    await act(() => router.navigate('/'))
    await user.click(await screen.findByRole('button', { name: 'Create week' }))
    await user.click(await screen.findByRole('button', { name: 'Everyone' }))
    expect(await screen.findByText('players available')).toBeInTheDocument()
    expect(useAppStore.getState().weeks[0]!.availability).not.toEqual({})

    // Generate → Groups tab
    await user.click(screen.getByRole('button', { name: /Generate groups/ }))
    expect((await screen.findAllByText(/^Court 1$/)).length).toBeGreaterThan(0)
    const week = useAppStore.getState().weeks[0]!
    expect(week.benched).toEqual([]) // odd numbers join an americano
    const placed = week.groups.flatMap((g) => g.playerIds)
    expect(new Set(placed).size).toBe(29) // everyone plays...
    expect(placed).toHaveLength(31) // ...and the two sample players who want 2 games get them

    // Confirm
    await user.click(screen.getByRole('button', { name: /Confirm groups/ }))
    expect(await screen.findByText(/Confirmed: counts towards history/)).toBeInTheDocument()

    // Results → record the first pairs group 6–4, 6–3
    await user.click(screen.getByRole('link', { name: '3. Results' }))
    const form = (await screen.findAllByRole('button', { name: 'Save result' }))[0]!.closest(
      'form',
    )!
    const games = within(form).getAllByRole('spinbutton')
    for (const [i, v] of ['6', '4', '6', '3'].entries()) await user.type(games[i]!, v)
    expect(within(form).getByText(/win \(2–0 in sets\)/)).toBeInTheDocument()
    await user.click(within(form).getByRole('button', { name: 'Save result' }))
    expect(await screen.findByText(/6–4, 6–3/)).toBeInTheDocument()

    // History shows it
    await act(() => router.navigate('/history'))
    expect(await screen.findByText('Standings')).toBeInTheDocument()
    expect(screen.getByText(/1 result recorded/)).toBeInTheDocument()
  }, 30_000)
})
