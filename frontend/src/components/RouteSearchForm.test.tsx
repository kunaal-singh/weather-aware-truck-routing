import '@testing-library/jest-dom/vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { RouteSearchForm } from './RouteSearchForm'

describe('RouteSearchForm', () => {
  it('validates that both locations are provided', () => {
    render(<RouteSearchForm onSubmit={vi.fn()} loading={false} />)
    fireEvent.submit(screen.getByRole('button', { name: /compare routes/i }).closest('form')!)
    expect(screen.getByRole('alert')).toHaveTextContent('Enter both an origin and destination.')
  })

  it('submits the selected interval and load in pounds', () => {
    const onSubmit = vi.fn()
    render(<RouteSearchForm onSubmit={onSubmit} loading={false} />)
    fireEvent.change(screen.getByPlaceholderText('City, state or address'), { target: { value: 'Chicago, IL' } })
    fireEvent.change(screen.getByPlaceholderText('Where are you headed?'), { target: { value: 'Denver, CO' } })
    fireEvent.change(screen.getByLabelText('Checkpoint interval'), { target: { value: '10' } })
    fireEvent.click(screen.getByRole('button', { name: /compare routes/i }))
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ origin: 'Chicago, IL', destination: 'Denver, CO', load_weight_lb: 32000, checkpoint_interval_miles: 10 }))
  })
})

