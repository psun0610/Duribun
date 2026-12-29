import assert from 'node:assert/strict'

export const chooseOption = async (control, label, value = label) => {
    await control.click()
    const list = control.page().getByRole('listbox')
    await list.waitFor()
    assert.equal(await control.getAttribute('aria-expanded'), 'true')
    const id = await control.getAttribute('aria-controls')
    assert.ok(id)
    assert.equal(await list.getAttribute('id'), id)
    await list.getByRole('option', {name:label, exact:true}).click()
    await list.waitFor({state:'hidden'})
    assert.equal(await control.getAttribute('aria-expanded'), 'false')
    assert.equal(await control.getAttribute('data-value'), value)
}

export const chooseRegion = (page, region) =>
    chooseOption(page.getByRole('combobox', {name:'지역', exact:true}), region)
