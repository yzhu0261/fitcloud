<script setup>
import LegalShell from '../components/LegalShell.vue'
</script>

<template>
  <LegalShell
    eyebrow="PRIVACY"
    title="Privacy Policy"
    description="How RepVelta handles account, fitness, nutrition, body measurement, and AI Coach information."
  >
    <section>
      <h2>1. Information RepVelta handles</h2>
      <p>RepVelta processes information you provide when creating an account and using its tracking tools.</p>
      <ul>
        <li><strong>Account information:</strong> email address, Cognito account identifier, display name, and authentication status.</li>
        <li><strong>Fitness information:</strong> workouts, exercises, sets, repetitions, weights, weekly goals, and saved plans.</li>
        <li><strong>Nutrition information:</strong> foods, calories, macronutrients, calorie goals, and meal history.</li>
        <li><strong>Body information:</strong> weight, body-fat percentage, waist measurements, targets, and optional notes.</li>
        <li><strong>AI Coach information:</strong> questions, recent conversation context, feedback, and relevant activity data used to prepare a response.</li>
      </ul>
    </section>

    <section>
      <h2>2. Where information is stored</h2>
      <p>Account authentication and configured cloud records are stored using Amazon Web Services, including Cognito, API Gateway, Lambda, and DynamoDB. AI Coach requests are processed through the configured OpenAI API integration.</p>
      <h3>Information stored on your device</h3>
      <p>Some convenience features—including hydration entries, draft activities, saved templates, and conversation history—may be stored in your browser. These records may not appear on another device and can be removed by clearing browser storage.</p>
    </section>

    <section>
      <h2>3. Why information is used</h2>
      <ul>
        <li>Provide authenticated workout, nutrition, progress, and account features.</li>
        <li>Calculate summaries, trends, goals, and weekly progress.</li>
        <li>Generate AI Coach responses when you choose to use that feature.</li>
        <li>Maintain security, diagnose failures, and improve reliability.</li>
      </ul>
      <p>RepVelta does not sell personal fitness or account information.</p>
    </section>

    <section>
      <h2>4. AI Coach data</h2>
      <p>When you send a message to AI Coach, the message and selected account, workout, nutrition, or progress context may be sent to the configured AI provider. Do not include information you do not want processed as part of that request.</p>
    </section>

    <section>
      <h2>5. Retention and deletion</h2>
      <p>You can edit or delete individual records in the application. The account deletion flow is designed to remove the profile and associated cloud fitness records before deleting the Cognito account. Locally stored information is also cleared where the browser permits it.</p>
    </section>

    <section>
      <h2>6. Security and choices</h2>
      <p>RepVelta uses authenticated API requests and user-scoped records, but no online service can guarantee absolute security. Keep your password private, sign out on shared devices, and report unexpected account activity promptly.</p>
    </section>
  </LegalShell>
</template>
