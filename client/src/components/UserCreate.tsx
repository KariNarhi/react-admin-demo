import { Create, SimpleForm, TextInput, required, email } from "react-admin";
import type { User } from "../types";
import { useTranslation } from 'react-i18next'

const UserCreate = () => {
  const { t } = useTranslation()
  return (
    <Create<User> title={t('createAUser', 'Create a User')}>
      <SimpleForm>
        <TextInput source="name" validate={required()} />
        <TextInput source="email" validate={[required(), email()]} />
      </SimpleForm>
    </Create>
  );
};

export default UserCreate;
