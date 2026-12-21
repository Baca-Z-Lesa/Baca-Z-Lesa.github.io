(() => {
  const form = document.getElementById('betaForm');
  const email = document.getElementById('betaEmail');
  const code = document.getElementById('betaCode');
  const change = document.getElementById('changeEmail');
  const submit = document.getElementById('betaSubmit');
  const feature = document.getElementById('betaFeature');
  const project = document.getElementById('betaProject');
  const status = document.getElementById('betaStatus');
  let step;
  let busy = false;

  function message(text, error = false) {
    status.dataset.error = String(error);
    status.textContent = text;
  }

  function show(next) {
    step = next;
    email.readOnly = step !== 'email';
    change.hidden = step === 'email';
    code.parentElement.hidden = step !== 'code';
    code.disabled = step !== 'code';
    code.required = step === 'code';
    code.value = '';
    submit.textContent = {
      email: 'Send verification code',
      code: 'Verify email and request access',
      apply: 'Request beta access'
    }[step];
  }

  if (!window.PG || PG.demo) {
    message('Open the Pro page outside demo mode to apply.', true);
    return;
  }
  const session = PG.session();
  email.value = session?.email || '';
  show(email.value ? 'apply' : 'email');
  submit.disabled = false;
  change.onclick = () => {
    show('email');
    email.value = '';
    email.focus();
    message('Verifying another email switches your Neural web account.');
  };
  project.oninput = () => project.setCustomValidity('');
  form.onsubmit = async event => {
    event.preventDefault();
    if (busy || form.hasAttribute('data-sent')) return;
    const address = email.value.trim().toLowerCase();
    const description = project.value.trim();
    if (description.length < 10) {
      project.setCustomValidity('Please describe your project in at least 10 characters.');
      project.reportValidity();
      return;
    }
    const selected = feature.value;
    busy = true;
    submit.disabled = change.disabled = feature.disabled = project.disabled = true;
    email.readOnly = true;
    message('Please wait…');
    try {
      if (step === 'email') {
        await PG.sendCode(address);
        show('code');
        message('Enter the code sent to ' + address + '.');
        code.focus();
        return;
      }
      if (step === 'code') {
        await PG.verify(address, code.value);
        show('apply');
      }
      if (PG.session()?.email?.toLowerCase() !== address) throw 'auth';
      const result = await PG.authed('POST', '/rest/v1/rpc/submit_feedback', {
        p_kind: 'other',
        p_body: '[NEURAL PRO BETA]\nFeature: ' + selected + '\nProject: ' + description,
        p_contact: '', p_version: SITE.version, p_lang: 'en'
      });
      if (!result.ok || !Number.isInteger(result.j)) {
        if (result.j?.code === '54000') throw 'limit';
        throw 'server';
      }
      form.dataset.sent = 'true';
      message('Request #' + result.j + ' received for ' + address + '. If approved, Pro will be available when you sign in to Neural.');
    } catch (error) {
      if (error === 'auth') {
        show('email');
        message('Verify your account again to continue.', true);
      } else if (error === 'limit') {
        message('You’ve reached the daily submission limit. Try again tomorrow.', true);
      } else if (step === 'code') {
        message('Verification failed. Check the code or choose another account to request a new one.', true);
      } else {
        message(step === 'email' ? 'Unable to send a code. Try again shortly.' :
          'Could not confirm your request. Check your connection and try again.', true);
      }
    } finally {
      busy = false;
      email.readOnly = step !== 'email';
      submit.disabled = change.disabled = feature.disabled = project.disabled = false;
    }
  };
})();
