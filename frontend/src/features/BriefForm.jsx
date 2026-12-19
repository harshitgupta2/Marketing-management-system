import { useState } from "react";
import { Button } from "../components/ui/Button.jsx";
import { SelectField, TextField } from "../components/ui/Field.jsx";
import { validateBrief } from "../lib/format.js";
import { AUDIENCES, EVENT_TYPES, PROGRAMS, emptyBrief } from "../lib/options.js";

export function BriefForm({ initialValues = emptyBrief, submitLabel, onSubmit, submitting, serverError }) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});

  function update(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = validateBrief(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    onSubmit({
      ...values,
      title: values.title.trim(),
      registrationGoal: Number(values.registrationGoal),
      paidBudget: Number(values.paidBudget),
    });
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-2" noValidate>
      <SelectField id="eventType" label="Event type" value={values.eventType} error={errors.eventType} onChange={(event) => update("eventType", event.target.value)}>
        <option value="">Select an event type</option>
        {EVENT_TYPES.map((option) => <option key={option}>{option}</option>)}
      </SelectField>
      <SelectField id="program" label="Program" value={values.program} error={errors.program} onChange={(event) => update("program", event.target.value)}>
        <option value="">Select a program</option>
        {PROGRAMS.map((option) => <option key={option}>{option}</option>)}
      </SelectField>
      <div className="md:col-span-2">
        <TextField id="title" label="Event title" value={values.title} error={errors.title} onChange={(event) => update("title", event.target.value)} />
      </div>
      <TextField id="eventDate" label="Event date" type="date" value={values.eventDate} error={errors.eventDate} onChange={(event) => update("eventDate", event.target.value)} />
      <TextField id="eventTime" label="Event time" type="time" value={values.eventTime} error={errors.eventTime} onChange={(event) => update("eventTime", event.target.value)} />
      <SelectField id="targetAudience" label="Target audience" value={values.targetAudience} error={errors.targetAudience} onChange={(event) => update("targetAudience", event.target.value)}>
        <option value="">Select an audience</option>
        {AUDIENCES.map((option) => <option key={option}>{option}</option>)}
      </SelectField>
      <TextField id="registrationGoal" label="Registration goal" type="number" min="1" step="1" value={values.registrationGoal} error={errors.registrationGoal} onChange={(event) => update("registrationGoal", event.target.value)} />
      <TextField id="paidBudget" label="Paid marketing budget (USD)" type="number" min="0" step="0.01" value={values.paidBudget} error={errors.paidBudget} onChange={(event) => update("paidBudget", event.target.value)} />
      {serverError ? <p role="alert" className="text-sm text-danger md:col-span-2">{serverError}</p> : null}
      <div className="md:col-span-2">
        <Button type="submit" disabled={submitting}>{submitting ? "Saving" : submitLabel}</Button>
      </div>
    </form>
  );
}
